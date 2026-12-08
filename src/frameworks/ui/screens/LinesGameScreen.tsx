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
import Animated, {
  type SharedValue,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { ArcillaBackdrop } from '../components/ArcillaBackdrop';
import {
  ArcillaHeader,
  ArcillaIconButton,
  ArcillaRestartButton,
  ArcillaStatPill,
  ArcillaWordmark,
} from '../components/ArcillaChrome';
import { GamePauseLayer } from '../components/GamePauseLayer';
import {
  SkiaPolygonCanvas,
  type SkiaPolygonCell,
} from '../components/SkiaPolygonCanvas';
import { useBoardFeedbackMotion } from '../components/use-board-feedback-motion';
import {
  useLanguage,
  useLocalizedText,
  useMessages,
} from '../i18n/LanguageContext';
import { BoardArea } from '../layout/BoardArea';
import { PORTRAIT_LAYOUT } from '../layout/portrait-layout';
import type {
  GameScreen,
  GameScreenProps,
} from '../navigation/game-screen-registry';
import { arcillaCopy } from '../theme/arcilla-copy';
import {
  ARCILLA_COLORS,
  ARCILLA_GEOMETRY,
  arcillaTileAt,
  arcillaVariantTheme,
} from '../theme/arcilla-theme';
import { BOARD_COLORS } from '../theme/board-colors';

const ORIGIN: BoardPoint = { x: 0, y: 0 };
const GAME_ID = 'hexa-lines';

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
  readonly onRestart: () => void;
}

const PLACED_SWATCH = arcillaTileAt(3);
const PLACED_CELL_COLOR = PLACED_SWATCH.face;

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
    const copy = arcillaCopy(useLanguage());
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

    if (game === null) {
      return (
        <View style={styles.screen}>
          <ArcillaBackdrop gameId={GAME_ID} />
          <ArcillaHeader
            sideWidth={96}
            left={
              navigation.canGoBack() ? (
                <ArcillaIconButton
                  icon="‹"
                  label={copy.back}
                  onPress={() => navigation.goBack()}
                />
              ) : undefined
            }
            center={<ArcillaWordmark gameId={GAME_ID} title="LINES" compact />}
            right={
              <ArcillaIconButton
                icon="⚙"
                label={t.navigation.settings}
                onPress={() => navigation.navigate('Settings')}
              />
            }
          />
          <View style={styles.waitingWrap}>
            <View style={styles.waitingCard}>
              <Text accessibilityLiveRegion="polite" style={styles.waitingText}>
                {t.lines.starting}
              </Text>
            </View>
          </View>
        </View>
      );
    }

    return (
      <View style={styles.frame}>
        <LinesGameView
          navigation={navigation}
          game={game}
          createProjection={createProjection}
          onRestart={() => navigation.replace('Variant', route.params)}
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
  onRestart,
}: LinesGameViewProps<TCoord>) {
  const t = useMessages();
  const copy = arcillaCopy(useLanguage());
  const theme = arcillaVariantTheme(GAME_ID);
  const insets = useSafeAreaInsets();
  const { boardMotionStyle, triggerPlace, triggerReject } =
    useBoardFeedbackMotion();
  const [view, setView] = useState(() => game.view);
  const [result, setResult] = useState<FinishGameOutput | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (result !== null) {
        navigation.replace('GameResult', {
          gameId: GAME_ID,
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
  const remainingPieces = view.tray.filter((slot) => slot !== null).length;

  function clearDrag() {
    setDragSlot(null);
    setDragPreview(null);
  }

  function place(slot: number, anchor: TCoord) {
    clearDrag();
    if (!game.place(slot, anchor)) {
      triggerReject();
      setMessage((m) => m.lines.doesNotFit);
      return;
    }
    triggerPlace();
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

    const canvasCells: SkiaPolygonCell[] = [];
    for (const { coord, occupied } of view.board) {
      const clearing = dragPreview?.preview.clearing.some(
        (cell) => cell.key() === coord.key(),
      );
      const preview = dragPreview?.preview.cells.some(
        (cell) => cell.key() === coord.key(),
      );
      if (clearing) {
        canvasCells.push({
          corners: projection.cornersOf(coord, ARCILLA_GEOMETRY.tileScale),
          color: ARCILLA_COLORS.previewClearing,
          kind: 'tile',
          cutback: ARCILLA_GEOMETRY.cornerCutback,
          highlightColor: ARCILLA_COLORS.goldStar,
          sideColor: ARCILLA_COLORS.goldStarBorder,
        });
      } else if (preview) {
        canvasCells.push({
          corners: projection.cornersOf(coord, ARCILLA_GEOMETRY.tileScale),
          color: dragPreview?.preview.valid
            ? ARCILLA_COLORS.previewValid
            : ARCILLA_COLORS.previewInvalid,
          kind: 'flat',
          cutback: ARCILLA_GEOMETRY.cornerCutback,
        });
      } else if (occupied) {
        canvasCells.push({
          corners: projection.cornersOf(coord, ARCILLA_GEOMETRY.tileScale),
          color: PLACED_SWATCH.face,
          kind: 'tile',
          cutback: ARCILLA_GEOMETRY.cornerCutback,
          highlightColor: PLACED_SWATCH.highlight,
          sideColor: PLACED_SWATCH.side,
          markColor: PLACED_SWATCH.mark,
          symbol: PLACED_SWATCH.symbol,
        });
      } else {
        canvasCells.push({
          corners: projection.cornersOf(coord, ARCILLA_GEOMETRY.cellScale),
          color: ARCILLA_COLORS.cellInsetMiddle,
          kind: 'recess',
          cutback: ARCILLA_GEOMETRY.cornerCutback,
          rimColor: ARCILLA_COLORS.cellRim,
          edgeColor: ARCILLA_COLORS.cellEdge,
        });
      }
    }

    view.tray.forEach((cells, slot) => {
      if (cells === null) return;
      const trayProjection = createProjection(trayCenter(slot), size * 0.63);
      const swatch = arcillaTileAt(slot);
      const scale = selected === slot ? 0.6 / 0.63 : 0.55 / 0.63;
      if (dragSlot === slot) {
        for (const coord of cells) {
          canvasCells.push({
            corners: trayProjection.cornersOf(coord, scale),
            color: '#94a3b866',
            kind: 'flat',
            cutback: ARCILLA_GEOMETRY.cornerCutback,
          });
        }
        return;
      }
      for (const coord of cells) {
        canvasCells.push({
          corners: trayProjection.cornersOf(coord, scale),
          color: swatch.face,
          kind: 'tile',
          cutback: ARCILLA_GEOMETRY.cornerCutback,
          highlightColor:
            selected === slot ? ARCILLA_COLORS.goldStar : swatch.highlight,
          sideColor: swatch.side,
          edgeColor: selected === slot ? ARCILLA_COLORS.goldStar : undefined,
          markColor: swatch.mark,
          symbol: swatch.symbol,
        });
      }
    });

    const activeGhostCells =
      dragSlot === null ? null : (view.tray[dragSlot] ?? null);
    const valid = dragPreview?.preview.valid ?? false;
    const floatingCells: SkiaPolygonCell[] = activeGhostCells
      ? activeGhostCells.map((coord) => ({
          corners: ghostProjection.cornersOf(coord, ARCILLA_GEOMETRY.tileScale),
          color: valid
            ? ARCILLA_COLORS.previewValid
            : ARCILLA_COLORS.previewInvalid,
          kind: 'tile',
          cutback: ARCILLA_GEOMETRY.cornerCutback,
          highlightColor: ARCILLA_COLORS.surfaceCream,
          sideColor: valid
            ? ARCILLA_COLORS.nodeCompletedEnd
            : ARCILLA_COLORS.cardDarkClay,
        }))
      : [];
    return {
      projection,
      trayTop,
      slotWidth,
      trayCenter,
      canvasCells,
      floatingCells,
    };
  }

  return (
    <View
      style={[
        styles.screen,
        { paddingBottom: Math.max(insets.bottom + 8, 12) },
      ]}
    >
      <ArcillaBackdrop gameId={GAME_ID} />
      <ArcillaHeader
        sideWidth={96}
        left={
          navigation.canGoBack() ? (
            <ArcillaIconButton
              icon="‹"
              label={copy.back}
              onPress={() => navigation.goBack()}
            />
          ) : undefined
        }
        center={<ArcillaWordmark gameId={GAME_ID} title="LINES" compact />}
        right={
          <ArcillaIconButton
            icon="⚙"
            label={t.navigation.settings}
            onPress={() => navigation.navigate('Settings')}
          />
        }
      />
      <View style={styles.hudRow}>
        <ArcillaStatPill
          icon="★"
          caption={copy.score}
          value={String(view.score)}
          accentColor={theme.primaryPillStart}
          style={styles.hudPill}
        />
        <ArcillaStatPill
          icon="⬢"
          caption={copy.left}
          value={`${remainingPieces}/${view.tray.length}`}
          style={styles.hudPill}
        />
      </View>
      <Animated.View style={[styles.boardShell, boardMotionStyle]}>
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
              trayTop,
              slotWidth,
              trayCenter,
              canvasCells,
              floatingCells,
            } = drawAt(size, edge);
            return (
              <View style={{ width: edge, height: playHeight }}>
                <View
                  pointerEvents="none"
                  style={[styles.trayBackdrop, { top: trayTop + 4 }]}
                />
                <SkiaPolygonCanvas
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
      </Animated.View>
      <View style={styles.footer}>
        <View style={styles.statusChip}>
          <Text
            accessibilityLiveRegion="polite"
            numberOfLines={PORTRAIT_LAYOUT.status.lines}
            style={styles.status}
          >
            {message}
          </Text>
        </View>
        <ArcillaRestartButton label={t.pause.restart} onPress={onRestart} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1 },
  trayTouch: { flex: 1 },
  screen: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: ARCILLA_COLORS.surfaceCream,
    paddingBottom: 12,
  },
  hudRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 18,
    marginBottom: 4,
    width: '100%',
    maxWidth: 420,
  },
  hudPill: { flex: 1 },
  boardShell: {
    flex: 1,
    width: '100%',
  },
  trayBackdrop: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: ARCILLA_COLORS.trayInset,
    borderColor: ARCILLA_COLORS.trayRimBottom,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderRadius: ARCILLA_GEOMETRY.trayRadius,
  },
  footer: {
    width: '100%',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
  },
  statusChip: {
    backgroundColor: ARCILLA_COLORS.surfaceCream,
    borderColor: ARCILLA_COLORS.surfaceCreamBorder,
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 6,
    minHeight: PORTRAIT_LAYOUT.status.minHeight,
    justifyContent: 'center',
    maxWidth: 380,
  },
  status: {
    fontSize: 14,
    fontWeight: '600',
    color: ARCILLA_COLORS.contentPrimary,
    textAlign: 'center',
  },
  waitingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  waitingCard: {
    backgroundColor: ARCILLA_COLORS.surfaceCream,
    borderColor: ARCILLA_COLORS.surfaceCreamBorder,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderRadius: 22,
    paddingHorizontal: 24,
    paddingVertical: 18,
  },
  waitingText: {
    fontSize: 16,
    fontWeight: '700',
    color: ARCILLA_COLORS.contentPrimary,
    textAlign: 'center',
  },
});
