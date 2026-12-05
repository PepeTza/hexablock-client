import { extentOf, originFor } from '@adapters/presentation/board/board-layout';
import type { FinishGameOutput } from '@application/use-cases/finish-game';
import { useFocusEffect } from '@react-navigation/native';
import type {
  BoardPoint,
  BoardProjectionFactory,
  IBoardProjection,
} from '@adapters/presentation/board/board-projection';
import type {
  FitGamePresenter,
  FitMoveRejectionReason,
} from '@adapters/presentation/hexa-fit/fit-game-presenter';
import type { LevelDefinition } from '@domain/content/level-definition';
import type { ICoord } from '@domain/engine/geometry/coord';
import type { ICellRenderer } from '@adapters/presentation/board/cell-renderer';
import type { PieceId } from '@domain/variants/hexa-fit/fit-state';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';

import { FitPieceTarget } from '../components/FitPieceTarget';
import { GamePauseLayer } from '../components/GamePauseLayer';
import {
  SkiaPolygonCanvas,
  type SkiaPolygonCell,
} from '../components/SkiaPolygonCanvas';
import { PORTRAIT_LAYOUT } from '../layout/portrait-layout';
import { BoardArea } from '../layout/BoardArea';
import type {
  GameScreen,
  GameScreenProps,
} from '../navigation/game-screen-registry';
import { useLocalizedText, useMessages } from '../i18n/LanguageContext';
import { BOARD_COLORS } from '../theme/board-colors';

type PiecePalette = readonly [string, ...string[]];
type FitPreview<TCoord extends ICoord> = ReturnType<
  FitGamePresenter<TCoord>['preview']
>;
const DEFAULT_PIECE_PALETTE: PiecePalette = [
  '#2859aa',
  '#9c4e2a',
  '#6b489b',
  '#117c75',
  '#963c65',
  '#647134',
];

function paletteColor(palette: PiecePalette, id: PieceId): string {
  return palette[id % palette.length] ?? palette[0];
}

/** Cell renderer of Hexa Fit for the menu demo (#118): each piece's colour. */
export const fitCellRenderer: ICellRenderer<PieceId> = {
  look: (pieceId) => ({
    color:
      pieceId === undefined
        ? BOARD_COLORS.emptyCell
        : paletteColor(DEFAULT_PIECE_PALETTE, pieceId),
    label: null,
  }),
};

interface FitGameViewProps<TCoord extends ICoord> {
  readonly navigation: GameScreenProps['navigation'];
  readonly piecePalette: PiecePalette;
  readonly game: FitGamePresenter<TCoord>;
  readonly createProjection: BoardProjectionFactory<TCoord>;
}

/**
 * The tray under the Hexa Fit figure, in cell units (RNF-07): its height,
 * where its pieces and their touch areas sit from its top, and the width
 * its pieces need side by side when the figure is narrower.
 */
const FIT_TRAY = {
  height: 3.8,
  pieceCenterY: 2,
  slotTop: 0.8,
  slotHeight: 2.8,
  minWidth: 7,
} as const;

/** Where the figure and the tray of a Fit board are, at its fitted size. */
interface FitLayout<TCoord extends ICoord> {
  readonly projection: IBoardProjection<TCoord>;
  readonly trayTop: number;
  readonly bottom: number;
  readonly edge: number;
}

/** What the composition root gives the Hexa Fit screen (#241). */
export interface FitGameScreenWiring<TCoord extends ICoord> {
  /** Starts the level's spec; throws if the spec is invalid. */
  readonly start: (level: LevelDefinition) => FitGamePresenter<TCoord>;
  /** The chosen level, bundled or downloaded (RN-38), read before it starts. */
  readonly loadLevel: (levelId: string) => Promise<LevelDefinition | undefined>;
  readonly createProjection: BoardProjectionFactory<TCoord>;
  /** Colours of the pieces, by piece id; a default palette otherwise. */
  readonly piecePalette?: PiecePalette;
}

/** What the screen shows while it has no game. */
type Waiting = 'starting' | 'unavailable';

/**
 * Factory of the Hexa Fit game screen: it loads the chosen level, starts it
 * and renders it. The typed presenter stays inside this closure, so the
 * `Variant` route only sees a `GameScreen` (#241, no casts).
 */
export function fitGameScreen<TCoord extends ICoord>({
  start,
  loadLevel,
  createProjection,
  piecePalette = DEFAULT_PIECE_PALETTE,
}: FitGameScreenWiring<TCoord>): GameScreen {
  return function FitGameScreen({ navigation, route }: GameScreenProps) {
    const t = useMessages();
    const levelId = route.params.levelId ?? null;
    const [game, setGame] = useState<FitGamePresenter<TCoord> | null>(null);
    const [waiting, setWaiting] = useState<Waiting>('starting');

    useEffect(() => {
      if (levelId === null) return;
      let active = true;
      setGame(null);
      setWaiting('starting');
      void loadLevel(levelId)
        .catch(() => undefined)
        .then((level) => {
          if (!active) return;
          if (level === undefined) {
            setWaiting('unavailable');
            return;
          }
          try {
            setGame(start(level));
          } catch (error) {
            // A level that cannot start (an invalid spec, a bug) must not leave
            // the screen on "Starting" forever: say it and log why.
            console.error('The Hexa Fit level could not start', error);
            setWaiting('unavailable');
          }
        });
      return () => {
        active = false;
      };
    }, [levelId]);

    return game === null || levelId === null ? (
      <Text accessibilityLiveRegion="polite">
        {levelId === null
          ? t.fit.chooseLevel
          : waiting === 'unavailable'
            ? t.fit.levelUnavailable
            : t.fit.starting}
      </Text>
    ) : (
      <View style={styles.frame}>
        <FitGameView
          key={game.levelId}
          navigation={navigation}
          piecePalette={piecePalette}
          game={game}
          createProjection={createProjection}
        />
        <GamePauseLayer
          controls={game.controls}
          navigation={navigation}
          route={route}
        />
      </View>
    );
  };
}

function FitGameView<TCoord extends ICoord>({
  navigation,
  piecePalette,
  game,
  createProjection,
}: FitGameViewProps<TCoord>) {
  const t = useMessages();
  const pieceColor = (id: PieceId) => paletteColor(piecePalette, id);
  const [view, setView] = useState(() => game.view);
  const [result, setResult] = useState<FinishGameOutput | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (result !== null) {
        navigation.replace('GameResult', {
          gameId: 'hexa-fit',
          // A proper name, never translated: Retry reuses it as the title.
          variantName: 'Hexa Fit',
          levelId: game.levelId,
          result,
        });
      }
    }, [game.levelId, navigation, result]),
  );
  const [selected, setSelected] = useState<PieceId | null>(null);
  const [draggedPiece, setDraggedPiece] = useState<PieceId | null>(null);
  const [preview, setPreview] = useState<FitPreview<TCoord> | null>(null);
  const previewKey = useRef<string | null>(null);
  const dragX = useSharedValue(0);
  const dragY = useSharedValue(0);
  const [message, setMessage] = useLocalizedText((m) => m.fit.instructions);
  const unit = createProjection({ x: 0, y: 0 }, 1);
  const figure = extentOf(
    view.board.map(({ coord }) => unit.centerOf(coord)),
    PORTRAIT_LAYOUT.cellMargin,
  );
  const selectedPlacement = view.placed.find(({ id }) => id === selected);
  const floatingNumberStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: dragX.value }, { translateY: dragY.value }],
  }));

  function clearDrag() {
    previewKey.current = null;
    setPreview(null);
    setDraggedPiece(null);
  }

  function run(
    action: () => FitMoveRejectionReason | null | void,
    keepSelection = false,
  ) {
    const reason = action();
    clearDrag();
    if (reason) {
      setMessage((m) => game.rejectionMessage(reason, m));
      return;
    }
    setView(game.view);
    if (!keepSelection) setSelected(null);
    setMessage((m) =>
      keepSelection ? m.common.chooseCell : m.fit.instructions,
    );
    const finish = game.finishIfOver();
    if (finish !== null) {
      void finish
        .then((result) => {
          if (result.kind === 'left') {
            setMessage((m) => m.fit.resultNotLoaded);
            return;
          }
          setResult(result.value);
        })
        .catch(() => setMessage((m) => m.fit.resultNotLoaded));
    }
  }

  function select(id: PieceId | null) {
    setSelected(id);
    setMessage((m) => (id === null ? m.fit.instructions : m.common.chooseCell));
  }

  function pointFrom(origin: BoardPoint, delta: BoardPoint): BoardPoint {
    return { x: origin.x + delta.x, y: origin.y + delta.y };
  }

  function dragTo(
    { projection, trayTop }: FitLayout<TCoord>,
    id: PieceId,
    origin: BoardPoint,
    delta: BoardPoint,
  ) {
    const point = pointFrom(origin, delta);
    if (point.y >= trayTop) {
      if (previewKey.current !== null) {
        previewKey.current = null;
        setPreview(null);
      }
      return;
    }
    const anchor = projection.coordAt(point);
    const key = anchor.key();
    if (previewKey.current === key) return;
    previewKey.current = key;
    setPreview(game.preview(id, anchor));
  }

  function drop(
    { projection, trayTop, bottom, edge }: FitLayout<TCoord>,
    id: PieceId,
    origin: BoardPoint,
    delta: BoardPoint,
    fromBoard: boolean,
  ) {
    const point = pointFrom(origin, delta);
    if (point.y >= trayTop) {
      if (fromBoard && point.y <= bottom && point.x >= 0 && point.x <= edge) {
        run(() => game.remove(id));
      } else {
        clearDrag();
      }
      return;
    }
    run(() => game.place(id, projection.coordAt(point)));
  }

  const highlighted = new Set(preview?.cells.map((cell) => cell.key()));
  const previewColor = preview?.valid ? '#66b693' : '#d56b6b';

  return (
    <View style={styles.screen}>
      <Text accessibilityRole="header" style={styles.title}>
        {t.fit.title}
      </Text>
      <View style={styles.stats}>
        <Text style={styles.stat}>{t.common.moves(view.moveCount)}</Text>
        <FitClock game={game} />
      </View>
      <BoardArea
        extent={{
          ...figure,
          width: Math.max(figure.width, FIT_TRAY.minWidth),
          height: figure.height + FIT_TRAY.height,
        }}
      >
        {({ cellSize: size, contentWidth: edge, height }) => {
          const trayTop = figure.height * size;
          const slotWidth = edge / game.pieceCount;
          const pieceSize = size * 0.69;
          const layout: FitLayout<TCoord> = {
            projection: createProjection(
              {
                x: edge / 2 - figure.center.x * size,
                y: originFor(figure, size).y,
              },
              size,
            ),
            trayTop,
            bottom: height,
            edge,
          };
          const { projection } = layout;
          const board = view.board.map(({ coord, pieceId }) => {
            const center = projection.centerOf(coord);
            const placement = view.placed.find(({ id }) => id === pieceId);
            const origin = placement
              ? projection.centerOf(placement.anchor)
              : center;
            return { coord, pieceId, center, placement, origin };
          });
          const tray = view.tray.map(({ id, cells }) => {
            const center = {
              x: slotWidth * (id + 0.5),
              y: trayTop + size * FIT_TRAY.pieceCenterY,
            };
            const trayProjection = createProjection(center, pieceSize);
            return {
              id,
              center,
              cells,
              trayProjection,
            };
          });
          const canvasCells: SkiaPolygonCell[] = [];
          const floatingCells: SkiaPolygonCell[] = [];
          const addFloatingCell = (
            id: PieceId,
            point: BoardPoint,
            origin: BoardPoint,
            cellProjection: IBoardProjection<TCoord>,
          ) => {
            floatingCells.push({
              corners: cellProjection.cornersAt(
                { x: point.x - origin.x, y: point.y - origin.y },
                0.94,
              ),
              color: pieceColor(id),
            });
          };
          for (const { coord, pieceId, center, origin } of board) {
            const dragging = pieceId !== undefined && pieceId === draggedPiece;
            if (dragging) {
              addFloatingCell(pieceId, center, origin, projection);
            }
            canvasCells.push({
              corners: projection.cornersOf(coord, 0.94),
              color: highlighted.has(coord.key())
                ? previewColor
                : pieceId === undefined || dragging
                  ? BOARD_COLORS.emptyCell
                  : pieceColor(pieceId),
            });
          }
          for (const { id, center, cells, trayProjection } of tray) {
            for (const cell of cells) {
              if (id === draggedPiece) {
                addFloatingCell(
                  id,
                  trayProjection.centerOf(cell),
                  center,
                  trayProjection,
                );
              } else {
                canvasCells.push({
                  corners: trayProjection.cornersOf(cell, 0.94),
                  color: pieceColor(id),
                });
              }
            }
          }
          return (
            <View style={{ width: edge, height }}>
              <View
                pointerEvents="none"
                style={[styles.tray, { top: trayTop }]}
              >
                <Text style={styles.trayLabel}>{t.fit.tray}</Text>
              </View>
              <SkiaPolygonCanvas
                width={edge}
                height={height}
                cells={canvasCells}
                floatingCells={floatingCells}
                dragX={dragX}
                dragY={dragY}
              />
              {board.map(({ coord, pieceId, center, placement, origin }) => (
                <FitPieceTarget
                  key={coord.key()}
                  label={t.common.cell(coord.key())}
                  hint={
                    pieceId === undefined
                      ? t.fit.empty
                      : t.common.piece(pieceId + 1)
                  }
                  selected={pieceId !== undefined && pieceId === selected}
                  style={{
                    position: 'absolute',
                    left: center.x - size * 0.82,
                    top: center.y - size * 0.85,
                    width: size * 1.64,
                    height: size * 1.7,
                  }}
                  onPress={() => {
                    if (selected !== null)
                      run(() => game.place(selected, coord));
                    else if (pieceId !== undefined) select(pieceId);
                  }}
                  dragOrigin={origin}
                  dragX={dragX}
                  dragY={dragY}
                  onDragStart={() => {
                    if (pieceId !== undefined) setDraggedPiece(pieceId);
                  }}
                  onDrag={
                    pieceId === undefined
                      ? undefined
                      : (delta) => dragTo(layout, pieceId, origin, delta)
                  }
                  onDrop={
                    pieceId === undefined
                      ? undefined
                      : (delta) => drop(layout, pieceId, origin, delta, true)
                  }
                  onCancel={clearDrag}
                >
                  {placement &&
                    placement.id !== draggedPiece &&
                    placement.anchor.key() === coord.key() && (
                      <View pointerEvents="none" style={styles.boardNumber}>
                        <Text accessible={false} style={styles.cellNumber}>
                          {placement.id + 1}
                        </Text>
                      </View>
                    )}
                </FitPieceTarget>
              ))}
              {tray.map(({ id, center }) => (
                <FitPieceTarget
                  key={id}
                  label={t.common.piece(id + 1)}
                  selected={selected === id}
                  style={[
                    styles.slot,
                    {
                      left: id * slotWidth + 4,
                      top: trayTop + size * FIT_TRAY.slotTop,
                      width: slotWidth - 8,
                      height: size * FIT_TRAY.slotHeight,
                      borderColor: selected === id ? '#2859aa' : 'transparent',
                    },
                  ]}
                  onPress={() => select(id)}
                  dragOrigin={center}
                  dragX={dragX}
                  dragY={dragY}
                  onDragStart={() => setDraggedPiece(id)}
                  onDrag={(delta) => dragTo(layout, id, center, delta)}
                  onDrop={(delta) => drop(layout, id, center, delta, false)}
                  onCancel={clearDrag}
                >
                  {id !== draggedPiece && (
                    <View pointerEvents="none" style={styles.trayNumber}>
                      <Text accessible={false} style={styles.cellNumber}>
                        {id + 1}
                      </Text>
                    </View>
                  )}
                </FitPieceTarget>
              ))}
              {draggedPiece !== null && (
                <Animated.View
                  pointerEvents="none"
                  style={[styles.floatingNumber, floatingNumberStyle]}
                >
                  <Text accessible={false} style={styles.cellNumber}>
                    {draggedPiece + 1}
                  </Text>
                </Animated.View>
              )}
            </View>
          );
        }}
      </BoardArea>
      <View style={styles.actions}>
        <Action
          label={t.fit.rotate}
          disabled={selected === null}
          onPress={() => {
            if (selected !== null) run(() => game.rotate(selected), true);
          }}
        />
        <Action
          label={t.fit.remove}
          disabled={selectedPlacement === undefined}
          onPress={() => {
            if (selectedPlacement !== undefined)
              run(() => game.remove(selectedPlacement.id));
          }}
        />
        <Action
          label={t.common.cancel}
          disabled={selected === null}
          onPress={() => select(null)}
        />
        <Action
          label={t.common.undo}
          disabled={!view.canUndo}
          onPress={() => run(() => game.undo())}
        />
        <Action
          label={t.common.redo}
          disabled={!view.canRedo}
          onPress={() => run(() => game.redo())}
        />
      </View>
      <Text
        accessibilityLiveRegion="polite"
        numberOfLines={PORTRAIT_LAYOUT.status.lines}
        style={styles.status}
      >
        {message}
      </Text>
    </View>
  );
}

function FitClock<TCoord extends ICoord>({
  game,
}: {
  readonly game: FitGamePresenter<TCoord>;
}) {
  const t = useMessages();
  const [seconds, setSeconds] = useState(() =>
    Math.floor(game.durationMs / 1000),
  );
  useEffect(() => {
    const interval = setInterval(
      () => setSeconds(Math.floor(game.durationMs / 1000)),
      250,
    );
    return () => clearInterval(interval);
  }, [game]);
  const minutes = Math.floor(seconds / 60);
  const remainder = String(seconds % 60).padStart(2, '0');
  return <Text style={styles.stat}>{t.fit.time(minutes, remainder)}</Text>;
}

function Action({
  label,
  disabled,
  onPress,
}: {
  readonly label: string;
  readonly disabled: boolean;
  readonly onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[styles.action, disabled && styles.disabled]}
    >
      <Text style={styles.actionLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1 },
  screen: {
    flex: 1,
    alignItems: 'center',
    paddingTop: PORTRAIT_LAYOUT.topInset,
    backgroundColor: '#f4f7fb',
  },
  title: { fontSize: 24, fontWeight: '700', color: '#17243c' },
  stats: { flexDirection: 'row', gap: 24, marginVertical: 8 },
  stat: {
    fontSize: 16,
    fontWeight: '600',
    color: '#17243c',
    fontVariant: ['tabular-nums'],
  },
  tray: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#e4ebf5',
    borderRadius: 12,
  },
  trayLabel: { marginTop: 6, textAlign: 'center', color: '#465671' },
  slot: { position: 'absolute', borderWidth: 2, borderRadius: 10 },
  cellNumber: { color: '#fff', fontWeight: '700' },
  boardNumber: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  trayNumber: {
    position: 'absolute',
    inset: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingNumber: {
    position: 'absolute',
    left: -16,
    top: -12,
    width: 32,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    margin: 12,
  },
  action: {
    minHeight: 44,
    minWidth: 48,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 10,
    backgroundColor: '#2859aa',
    borderRadius: 8,
  },
  disabled: { opacity: 0.43 },
  actionLabel: { color: '#fff', fontWeight: '600' },
  status: {
    minHeight: PORTRAIT_LAYOUT.status.minHeight,
    fontSize: 15,
    color: '#465671',
    textAlign: 'center',
    paddingHorizontal: 16,
  },
});
