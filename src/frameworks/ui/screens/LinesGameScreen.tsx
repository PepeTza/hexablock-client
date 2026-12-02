import { extentOf, originFor } from '@adapters/presentation/board/board-layout';
import type { FinishGameOutput } from '@application/use-cases/finish-game';
import { useFocusEffect } from '@react-navigation/native';
import type {
  BoardPoint,
  BoardProjectionFactory,
} from '@adapters/presentation/board/board-projection';
import type { ICellRenderer } from '@adapters/presentation/board/cell-renderer';
import type { LinesGamePresenter } from '@adapters/presentation/hexa-lines/lines-game-presenter';
import type { LinesPlacementPreview } from '@adapters/presentation/hexa-lines/lines-placement-preview';
import type { ICoord } from '@domain/engine/geometry/coord';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { type SharedValue, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { GamePauseLayer } from '../components/GamePauseLayer';
import { PORTRAIT_LAYOUT } from '../layout/portrait-layout';
import { BoardArea } from '../layout/BoardArea';
import { SkiaHexCanvas, type SkiaHexCell } from '../components/SkiaHexCanvas';
import type {
  GameScreen,
  GameScreenProps,
} from '../navigation/game-screen-registry';
import { useLocalizedText, useMessages } from '../i18n/LanguageContext';
import { BOARD_COLORS } from '../theme/board-colors';

const ORIGIN: BoardPoint = { x: 0, y: 0 };

interface TrayPieceTargetProps {
  readonly slot: number;
  readonly center: BoardPoint;
  readonly size: number;
  readonly touchWidth: number;
  readonly selected: boolean;
  readonly dragX: SharedValue<number>;
  readonly dragY: SharedValue<number>;
  readonly onSelect: () => void;
  readonly onDragStart: () => void;
  readonly onDragMove: (x: number, y: number) => void;
  readonly onDrop: (x: number, y: number) => void;
  readonly onCancel: () => void;
}

function TrayPieceTarget({
  slot,
  center,
  size,
  touchWidth,
  selected,
  dragX,
  dragY,
  onSelect,
  onDragStart,
  onDragMove,
  onDrop,
  onCancel,
}: TrayPieceTargetProps) {
  const t = useMessages();
  const startX = useSharedValue(center.x);
  const startY = useSharedValue(center.y);
  const callbacks = useRef({
    onDragStart,
    onDragMove,
    onDrop,
    onCancel,
  });
  useLayoutEffect(() => {
    callbacks.current = { onDragStart, onDragMove, onDrop, onCancel };
  }, [onDragStart, onDragMove, onDrop, onCancel]);

  const notifyStart = useCallback(() => callbacks.current.onDragStart(), []);
  const notifyMove = useCallback(
    (x: number, y: number) => callbacks.current.onDragMove(x, y),
    [],
  );
  const notifyDrop = useCallback(
    (x: number, y: number) => callbacks.current.onDrop(x, y),
    [],
  );
  const notifyCancel = useCallback(() => callbacks.current.onCancel(), []);

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .minDistance(6)
        .maxPointers(1)
        .onStart(() => {
          'worklet';
          startX.value = center.x;
          startY.value = center.y;
          dragX.value = center.x;
          dragY.value = center.y;
          scheduleOnRN(notifyStart);
        })
        .onUpdate((event) => {
          'worklet';
          const nextX = startX.value + event.translationX;
          const nextY = startY.value + event.translationY;
          dragX.value = nextX;
          dragY.value = nextY;
          scheduleOnRN(notifyMove, nextX, nextY);
        })
        .onEnd((event) => {
          'worklet';
          scheduleOnRN(
            notifyDrop,
            startX.value + event.translationX,
            startY.value + event.translationY,
          );
        })
        .onFinalize((_event, success) => {
          'worklet';
          if (!success) {
            scheduleOnRN(notifyCancel);
          }
        }),
    [
      center.x,
      center.y,
      dragX,
      dragY,
      notifyCancel,
      notifyDrop,
      notifyMove,
      notifyStart,
      startX,
      startY,
    ],
  );

  return (
    <GestureDetector gesture={pan}>
      <View
        style={{
          position: 'absolute',
          left: center.x - touchWidth / 2,
          top: center.y - 2 * size,
          width: touchWidth,
          height: size * 4,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.common.piece(slot + 1)}
          accessibilityState={{ selected }}
          onPress={onSelect}
          style={styles.trayTouch}
        />
      </View>
    </GestureDetector>
  );
}

interface DragPreview<TCoord extends ICoord> {
  readonly slot: number;
  readonly anchor: TCoord;
  readonly preview: LinesPlacementPreview<TCoord>;
}

interface LinesGameViewProps<TCoord extends ICoord> {
  readonly navigation: GameScreenProps['navigation'];
  readonly game: LinesGamePresenter<TCoord>;
  readonly createProjection: BoardProjectionFactory<TCoord>;
}

const PLACED_CELL_COLOR = '#2859aa';

/** Cell renderer of Hexa Lines for the menu demo (#118): placed or empty. */
export const linesCellRenderer: ICellRenderer<string> = {
  look: (cell) => ({
    color: cell === undefined ? BOARD_COLORS.emptyCell : PLACED_CELL_COLOR,
    label: null,
  }),
};

/**
 * The tray under the Hexa Lines board, in cell units (RNF-07): its height,
 * the height of the centre of its pieces from its top, and the width its
 * three slots need so a flat five-cell piece fits its slot.
 */
const LINES_TRAY = { height: 6, pieceCenterY: 2.6, minWidth: 16.5 } as const;

/** What the composition root gives the Hexa Lines screen (#241). */
export interface LinesGameScreenWiring<TCoord extends ICoord> {
  /** Starts a game with the seed, or a random one when there is none. */
  readonly start: (seed?: number) => LinesGamePresenter<TCoord>;
  /** The seed the admin fixed (RN-05), read before the game starts. */
  readonly loadSeed?: () => Promise<number | undefined>;
  readonly createProjection: BoardProjectionFactory<TCoord>;
}

/**
 * Factory of the Hexa Lines game screen: the returned screen keeps the typed
 * presenter inside this closure, so the `Variant` route only sees a
 * `GameScreen` (`GameScreenRegistry`, no casts).
 */
export function linesGameScreen<TCoord extends ICoord>({
  start,
  loadSeed,
  createProjection,
}: LinesGameScreenWiring<TCoord>): GameScreen {
  return function LinesGameScreen({ navigation, route }: GameScreenProps) {
    const t = useMessages();
    const [game, setGame] = useState(() => (loadSeed ? null : start()));

    useEffect(() => {
      if (!loadSeed) return;
      let active = true;
      void loadSeed()
        .catch(() => undefined)
        .then((seed) => {
          if (active) setGame(start(seed));
        });
      return () => {
        active = false;
      };
    }, []);

    return game === null ? (
      <Text accessibilityLiveRegion="polite">{t.lines.starting}</Text>
    ) : (
      <View style={styles.frame}>
        <LinesGameView
          navigation={navigation}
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

function LinesGameView<TCoord extends ICoord>({
  navigation,
  game,
  createProjection,
}: LinesGameViewProps<TCoord>) {
  const t = useMessages();
  const [view, setView] = useState(() => game.view);
  const [result, setResult] = useState<FinishGameOutput | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (result !== null) {
        navigation.replace('GameResult', {
          gameId: 'hexa-lines',
          variantName: 'Hexa Lines',
          levelId: null,
          result,
        });
      }
    }, [navigation, result]),
  );
  const [selected, setSelected] = useState<number | null>(null);
  const [dragSlot, setDragSlot] = useState<number | null>(null);
  const [dragPreview, setDragPreview] = useState<DragPreview<TCoord> | null>(
    null,
  );
  const [message, setMessage] = useLocalizedText((m) => m.lines.instructions);
  const dragX = useSharedValue(0);
  const dragY = useSharedValue(0);
  const unit = createProjection(ORIGIN, 1);
  const boardExtent = extentOf(
    view.board.map(({ coord }) => unit.centerOf(coord)),
    PORTRAIT_LAYOUT.cellMargin,
  );

  function clearDrag() {
    setDragSlot(null);
    setDragPreview(null);
  }

  function place(slot: number, anchor: TCoord) {
    clearDrag();
    if (!game.place(slot, anchor)) {
      setMessage((m) => m.lines.doesNotFit);
      return;
    }
    setSelected(null);
    setView(game.view);
    setMessage((m) => m.lines.instructions);
    const finish = game.finishIfOver();
    if (finish !== null) {
      const showFinishError = () => setMessage((m) => m.common.resultNotSaved);
      void finish
        .then((outcome) => outcome.fold(showFinishError, setResult))
        .catch(showFinishError);
    }
  }

  /** The board, the tray and the dragged piece at the fitted cell size. */
  function drawAt(size: number, edge: number) {
    // Centred across the drawing, which may be wider than the board.
    const projection = createProjection(
      {
        x: edge / 2 - boardExtent.center.x * size,
        y: originFor(boardExtent, size).y,
      },
      size,
    );
    const ghostProjection = createProjection(ORIGIN, size);
    const slotWidth = edge / view.tray.length;
    const trayTop = boardExtent.height * size;
    const trayCenter = (slot: number) => ({
      x: slotWidth * (slot + 0.5),
      y: trayTop + size * LINES_TRAY.pieceCenterY,
    });

    const canvasCells: SkiaHexCell[] = [];
    for (const { coord, occupied } of view.board) {
      const center = projection.centerOf(coord);
      const clearing = dragPreview?.preview.clearing.some(
        (cell) => cell.key() === coord.key(),
      );
      const preview = dragPreview?.preview.cells.some(
        (cell) => cell.key() === coord.key(),
      );
      const color = clearing
        ? '#e3a745'
        : preview
          ? dragPreview?.preview.valid
            ? '#66b693'
            : '#d56b6b'
          : occupied
            ? PLACED_CELL_COLOR
            : BOARD_COLORS.emptyCell;
      canvasCells.push({ point: center, size: size * 0.91, color });
    }

    view.tray.forEach((cells, slot) => {
      if (cells === null) return;
      const trayProjection = createProjection(trayCenter(slot), size * 0.63);
      const color =
        dragSlot === slot
          ? '#94a3b866'
          : selected === slot
            ? '#2e826d'
            : '#2859aa';
      for (const coord of cells) {
        canvasCells.push({
          point: trayProjection.centerOf(coord),
          size: size * 0.55,
          color,
        });
      }
    });

    const activeGhostCells =
      dragSlot === null ? null : (view.tray[dragSlot] ?? null);
    const floatingColor = dragPreview?.preview.valid
      ? '#4eaa84b0'
      : '#db6b6ba8';
    const floatingCells: SkiaHexCell[] = activeGhostCells
      ? activeGhostCells.map((coord) => ({
          point: ghostProjection.centerOf(coord),
          size: size * 0.87,
          color: floatingColor,
        }))
      : [];
    return { projection, slotWidth, trayCenter, canvasCells, floatingCells };
  }

  return (
    <View style={styles.screen}>
      <Text accessibilityRole="header" style={styles.score}>
        {t.common.score(view.score)}
      </Text>
      <BoardArea
        extent={{
          ...boardExtent,
          width: Math.max(boardExtent.width, LINES_TRAY.minWidth),
          height: boardExtent.height + LINES_TRAY.height,
        }}
      >
        {({ cellSize: size, width: edge, height: playHeight }) => {
          const {
            projection,
            slotWidth,
            trayCenter,
            canvasCells,
            floatingCells,
          } = drawAt(size, edge);
          return (
            <View style={{ width: edge, height: playHeight }}>
              <SkiaHexCanvas
                width={edge}
                height={playHeight}
                cells={canvasCells}
                floatingCells={floatingCells}
                dragX={dragX}
                dragY={dragY}
              />
              {view.board.map(({ coord }) => {
                const center = projection.centerOf(coord);
                return (
                  <Pressable
                    key={coord.key()}
                    accessibilityRole="button"
                    accessibilityLabel={t.common.cell(coord.key())}
                    onPress={() => {
                      if (selected !== null) place(selected, coord);
                    }}
                    style={{
                      position: 'absolute',
                      left: center.x - size * 0.73,
                      top: center.y - size * 0.72,
                      width: size * 1.46,
                      height: size * 1.44,
                    }}
                  />
                );
              })}
              {view.tray.map(
                (cells, slot) =>
                  cells && (
                    <TrayPieceTarget
                      key={slot}
                      slot={slot}
                      center={trayCenter(slot)}
                      touchWidth={Math.min(slotWidth, size * 4.5)}
                      size={size}
                      selected={selected === slot}
                      dragX={dragX}
                      dragY={dragY}
                      onSelect={() => {
                        setSelected(slot);
                        setMessage((m) => m.common.chooseCell);
                      }}
                      onDragStart={() => {
                        setDragSlot(slot);
                      }}
                      onDragMove={(x, y) => {
                        const anchor = projection.coordAt({ x, y });
                        setDragPreview((previous) => {
                          if (
                            previous?.slot === slot &&
                            previous.anchor.key() === anchor.key()
                          ) {
                            return previous;
                          }
                          return {
                            slot,
                            anchor,
                            preview: game.preview(slot, anchor),
                          };
                        });
                      }}
                      onDrop={(x, y) =>
                        place(slot, projection.coordAt({ x, y }))
                      }
                      onCancel={clearDrag}
                    />
                  ),
              )}
            </View>
          );
        }}
      </BoardArea>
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

const styles = StyleSheet.create({
  frame: { flex: 1 },
  trayTouch: { flex: 1 },
  screen: {
    flex: 1,
    alignItems: 'center',
    paddingTop: PORTRAIT_LAYOUT.topInset,
    backgroundColor: '#f4f7fb',
  },
  score: { fontSize: 24, color: '#17243c', fontWeight: '700' },
  status: {
    minHeight: PORTRAIT_LAYOUT.status.minHeight,
    fontSize: 15,
    color: '#465671',
    paddingHorizontal: 16,
    textAlign: 'center',
  },
});
