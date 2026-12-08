import { extentOf, originFor } from '@adapters/presentation/board/board-layout';
import type {
  BoardPoint,
  BoardProjectionFactory,
} from '@adapters/presentation/board/board-projection';
import type { ICellRenderer } from '@adapters/presentation/board/cell-renderer';
import { chipTowerHeadroom } from '@adapters/presentation/board/chip-tower';
import type {
  SortFrameView,
  SortGamePresenter,
  SortStepView,
  SortTransferView,
} from '@adapters/presentation/hexa-sort/sort-game-presenter';
import type { FinishGameOutput } from '@application/use-cases/finish-game';
import type { LevelDefinition } from '@domain/content/level-definition';
import type { ICoord } from '@domain/engine/geometry/coord';
import type { ColorStack } from '@domain/variants/hexa-sort/color-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  type HostInstance,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Reanimated, {
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ArcillaBackdrop } from '../components/ArcillaBackdrop';
import {
  ArcillaHeader,
  ArcillaIconButton,
  ArcillaProgressBar,
  ArcillaRestartButton,
  ArcillaStatPill,
  ArcillaWordmark,
} from '../components/ArcillaChrome';
import {
  buildSortPlayAreaPolygons,
  ChipStack,
  type StackCornersAt,
  chipColor,
  chipTowerTopY,
  StackCountLabel,
} from '../components/ColorStackCell';
import { GamePauseLayer } from '../components/GamePauseLayer';
import { SkiaPolygonCanvas } from '../components/SkiaPolygonCanvas';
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
  arcillaVariantTheme,
} from '../theme/arcilla-theme';
import { BOARD_COLORS } from '../theme/board-colors';

const GAME_ID = 'hexa-sort';

/** Cell scale within its slot so beveled rims remain crisp. */
const CELL_SCALE = ARCILLA_GEOMETRY.cellScale;

/** How long each cascade step stays on screen: animation timing only. */
const FRAME_MS = 350;
/**
 * Cell units under the board for the next stack, so the board and the tray
 * fit together (RNF-07); its label keeps `PORTRAIT_LAYOUT.labelHeight`.
 */
const SORT_TRAY_CELLS = 2;
/** How long the moved chips take to fly to their target, within a step. */
const FLY_MS = 250;

/** What the board shows now: a step, with the chips still in flight. */
interface ShownStep<TCoord extends ICoord> {
  readonly board: SortFrameView<TCoord>;
  readonly flight: SortTransferView<TCoord> | null;
}

/**
 * The board while a transfer flies: the source already without its chips and
 * the target still as it was before the step.
 */
function boardInFlight<TCoord extends ICoord>(
  step: SortStepView<TCoord>,
  previous: SortFrameView<TCoord>,
  target: TCoord,
): SortFrameView<TCoord> {
  return step.board.map((cell) =>
    cell.coord.key() === target.key()
      ? (previous.find((before) => before.coord.key() === target.key()) ?? cell)
      : cell,
  );
}

interface SortGameViewProps<TCoord extends ICoord> {
  readonly navigation: GameScreenProps['navigation'];
  readonly variantName: string;
  readonly levelId: string;
  readonly game: SortGamePresenter<TCoord>;
  readonly createProjection: BoardProjectionFactory<TCoord>;
  readonly onRestart: () => void;
}

/**
 * Cell renderer of Hexa Sort for the menu demo (#118): the colour of the
 * top chip and the number of chips.
 */
export const sortCellRenderer: ICellRenderer<ColorStack> = {
  look: (stack) => {
    const top = stack?.chips.at(-1);
    return top === undefined || stack === undefined
      ? { color: BOARD_COLORS.emptyCell, label: null }
      : {
          color: chipColor(top),
          label: {
            text: String(stack.chips.length),
            color: ARCILLA_COLORS.contentInverse,
          },
        };
  },
};

/** What the composition root gives the Hexa Sort screen (#241). */
export interface SortGameScreenWiring<TCoord extends ICoord> {
  /** Starts the level's spec with the seed, or a random one when there is none. */
  readonly start: (
    level: LevelDefinition,
    seed?: number,
  ) => SortGamePresenter<TCoord>;
  /** The chosen level, bundled or downloaded (RN-38), read before it starts. */
  readonly loadLevel: (levelId: string) => Promise<LevelDefinition | undefined>;
  /** The seed the admin fixed for the level (RN-05, D-15), read before it starts. */
  readonly loadSeed: (levelId: string) => Promise<number | undefined>;
  readonly createProjection: BoardProjectionFactory<TCoord>;
}

/** What the screen shows while it has no game. */
type Waiting = 'starting' | 'unavailable';

/**
 * Factory of the passive Hexa Sort screen: it loads the chosen level and its
 * seed, starts the level and renders it. The typed presenter stays inside
 * this closure, so the `Variant` route only sees a `GameScreen` (#241, no
 * casts).
 */
export function sortGameScreen<TCoord extends ICoord>({
  start,
  loadLevel,
  loadSeed,
  createProjection,
}: SortGameScreenWiring<TCoord>): GameScreen {
  return function SortGameScreen({ navigation, route }: GameScreenProps) {
    const t = useMessages();
    const copy = arcillaCopy(useLanguage());
    const levelId = route.params.levelId ?? null;
    const [game, setGame] = useState<SortGamePresenter<TCoord> | null>(null);
    const [waiting, setWaiting] = useState<Waiting>('starting');

    useEffect(() => {
      if (levelId === null) return;
      let active = true;
      setGame(null);
      setWaiting('starting');
      void Promise.all([
        loadLevel(levelId).catch(() => undefined),
        loadSeed(levelId).catch(() => undefined),
      ]).then(([level, seed]) => {
        if (!active) return;
        if (level === undefined) {
          setWaiting('unavailable');
          return;
        }
        try {
          setGame(start(level, seed));
        } catch (error) {
          // A level that cannot start (an invalid spec, a bug) must not leave
          // the screen on "Starting" forever: say it and log why.
          console.error('The Hexa Sort level could not start', error);
          setWaiting('unavailable');
        }
      });
      return () => {
        active = false;
      };
    }, [levelId]);

    if (game === null || levelId === null) {
      const waitMessage =
        levelId === null
          ? t.sort.chooseLevel
          : waiting === 'unavailable'
            ? t.sort.levelUnavailable
            : t.sort.starting;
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
            center={<ArcillaWordmark gameId={GAME_ID} title="SORT" compact />}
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
                {waitMessage}
              </Text>
            </View>
          </View>
        </View>
      );
    }

    return (
      <View style={styles.frame}>
        <SortGameView
          navigation={navigation}
          variantName={route.params.name}
          levelId={levelId}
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

/**
 * The player drags the tray stack onto a cell. Each placement is shown as its
 * cascade steps, one every `FRAME_MS`; in a transfer the moved chips fly from
 * their stack to the target (`FLY_MS`). Then the screen tells the presenter
 * the resolution was shown (D-22). Dragging is off while a cascade is on
 * screen (RN-06), and the session rejects moves too. The drag uses
 * `react-native-gesture-handler`, which also works on the web build (D-24).
 */
function SortGameView<TCoord extends ICoord>({
  navigation,
  variantName,
  levelId,
  game,
  createProjection,
  onRestart,
}: SortGameViewProps<TCoord>) {
  const t = useMessages();
  const copy = arcillaCopy(useLanguage());
  const theme = arcillaVariantTheme(GAME_ID);
  const insets = useSafeAreaInsets();
  const { boardMotionStyle, triggerPlace, triggerReject } =
    useBoardFeedbackMotion();
  const [view, setView] = useState(() => game.view);
  const [shown, setShown] = useState<ShownStep<TCoord> | null>(null);
  const flightProgress = useRef(new Animated.Value(0)).current;
  const [result, setResult] = useState<FinishGameOutput | null>(null);
  const [message, setMessage] = useLocalizedText((m) => m.sort.instructions);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const boardRef = useRef<HostInstance>(null);
  const boardOrigin = useRef<BoardPoint | null>(null);
  const dragX = useSharedValue(0);
  const dragY = useSharedValue(0);
  const [draggingTray, setDraggingTray] = useState(false);
  // Updated every render, so the gesture always drops on the current board.
  const drop = useRef<(finger: BoardPoint) => void>(() => undefined);
  const trayCountStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: dragX.value }, { translateY: dragY.value }],
  }));

  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);
  useEffect(() => clearTimers, [clearTimers]);

  useFocusEffect(
    useCallback(() => {
      if (result !== null) {
        navigation.replace('GameResult', {
          gameId: GAME_ID,
          variantName,
          levelId,
          result,
        });
      }
      // Cascade timers keep running on blur: the last one releases the lock
      // (D-22). They are cleared only when the screen unmounts.
    }, [levelId, navigation, result, variantName]),
  );

  const finish = useCallback(() => {
    const outcome = game.finishIfOver();
    if (outcome === null) return;
    const showFinishError = () => setMessage((m) => m.common.resultNotSaved);
    void outcome
      .then((either) => either.fold(showFinishError, setResult))
      .catch(showFinishError);
  }, [game, setMessage]);

  // Pausing mid-cascade drops the lock (D-22): on resume the board is shown
  // as it is and, if that cascade ended the game, it finishes.
  useEffect(
    () =>
      game.controls.onPauseChange(() => {
        setView(game.view);
        finish();
      }),
    [game, finish],
  );

  const place = useCallback(
    (coord: TCoord) => {
      if (game.view.isResolving || game.view.isOver) return;
      const placement = game.place(coord);
      if (placement.kind === 'rejected') {
        triggerReject();
        setMessage((m) => game.rejectionMessage(placement.reason, m));
        return;
      }
      triggerPlace();
      const { steps } = placement;
      setView(game.view);
      setMessage((m) => m.sort.sorting);
      const at = (ms: number, action: () => void) =>
        timers.current.push(setTimeout(action, ms));
      steps.forEach((step, index) => {
        const start = index * FRAME_MS;
        const { transfer } = step;
        const previous = steps[index - 1]?.board;
        if (transfer !== null && previous !== undefined) {
          at(start, () => {
            setShown({
              board: boardInFlight(step, previous, transfer.to),
              flight: transfer,
            });
            flightProgress.setValue(0);
            Animated.timing(flightProgress, {
              toValue: 1,
              duration: FLY_MS,
              useNativeDriver: true,
            }).start();
          });
        }
        at(transfer === null ? start : start + FLY_MS, () =>
          setShown({ board: step.board, flight: null }),
        );
      });
      timers.current.push(
        setTimeout(() => {
          game.resolutionDone();
          setShown(null);
          setView(game.view);
          setMessage((m) => m.sort.instructions);
          finish();
        }, steps.length * FRAME_MS),
      );
    },
    [finish, flightProgress, game, setMessage, triggerPlace, triggerReject],
  );

  const pan = usePanGesture({
    runOnJS: true,
    enabled: !view.isResolving && !view.isOver,
    onActivate: () => {
      setDraggingTray(true);
      boardRef.current?.measureInWindow((x, y) => {
        boardOrigin.current = { x, y };
      });
    },
    onUpdate: ({ translationX, translationY }) => {
      dragX.value = translationX;
      dragY.value = translationY;
    },
    onDeactivate: ({ absoluteX, absoluteY, canceled }) => {
      if (!canceled) drop.current({ x: absoluteX, y: absoluteY });
    },
    onFinalize: () => {
      dragX.value = 0;
      dragY.value = 0;
      setDraggingTray(false);
    },
  });

  const board = shown?.board ?? view.board;
  const flight = shown?.flight ?? null;
  const unitProjection = createProjection({ x: 0, y: 0 }, 1);
  // Room above the top row for the tallest tower (#249), in slot units:
  // the drawn cell is CELL_SCALE slots, and the headroom grows with it.
  const headroomSpan = chipTowerHeadroom(CELL_SCALE);
  const cells = extentOf(
    board.map(({ coord }) => unitProjection.centerOf(coord)),
    PORTRAIT_LAYOUT.cellMargin,
  );
  // The headroom goes on top, so the extent's centre moves up by half of it
  // and the cells sit lower in the box.
  const boardExtent = {
    width: cells.width,
    height: cells.height + headroomSpan,
    center: { x: cells.center.x, y: cells.center.y - headroomSpan / 2 },
  };
  const goalRatio = view.goalTarget > 0 ? view.goals / view.goalTarget : 0;

  return (
    <View
      style={[
        styles.screen,
        { paddingBottom: Math.max(insets.bottom + 8, 10) },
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
        center={<ArcillaWordmark gameId={GAME_ID} title="SORT" compact />}
        right={
          <ArcillaIconButton
            icon="⚙"
            label={t.navigation.settings}
            onPress={() => navigation.navigate('Settings')}
          />
        }
      />
      <View style={styles.hudContainer}>
        <View style={styles.goalCard}>
          <View style={styles.goalHeader}>
            <Text accessibilityRole="header" style={styles.goalLabel}>
              {t.sort.goals(view.goals, view.goalTarget)}
            </Text>
          </View>
          <ArcillaProgressBar
            ratio={goalRatio}
            label={t.sort.goals(view.goals, view.goalTarget)}
          />
        </View>
        <View style={styles.hudRow}>
          <ArcillaStatPill
            icon="★"
            caption={copy.score}
            value={String(view.score)}
            accentColor={theme.primaryPillStart}
            style={styles.hudPill}
          />
          <ArcillaStatPill
            icon="◆"
            caption={copy.moves}
            value={String(view.moveCount)}
            style={styles.hudPill}
          />
        </View>
      </View>
      {/* The board and, under it, the next stack (with its own tower room)
          share the measured space; the label keeps its pixel height. */}
      <Reanimated.View style={[styles.boardShell, boardMotionStyle]}>
        <BoardArea
          extent={{
            ...boardExtent,
            height: boardExtent.height + SORT_TRAY_CELLS + headroomSpan,
          }}
          reservedHeight={PORTRAIT_LAYOUT.labelHeight}
        >
          {({ cellSize: size }) => {
            const boardWidth = boardExtent.width * size;
            const headroom = headroomSpan * size;
            const boardHeight = boardExtent.height * size;
            const playWidth = Math.max(boardWidth, size * 2);
            const boardLeft = (playWidth - boardWidth) / 2;
            const trayLabelTop = boardHeight;
            const trayBoxTop = trayLabelTop + PORTRAIT_LAYOUT.labelHeight;
            const trayBoxHeight = size * 2 + headroom;
            const playHeight = trayBoxTop + trayBoxHeight;
            const trayCenter = {
              x: playWidth / 2,
              y: trayBoxTop + size + headroom,
            };
            const projection = createProjection(
              originFor(boardExtent, size),
              size,
            );
            const cellSize = size * CELL_SCALE;
            const cornersAt: StackCornersAt = (center, scale = 1) =>
              projection.cornersAt(center, CELL_SCALE * scale);
            // Top to bottom: a tall tower covers part of the cell above it (#249).
            const cellsTopToBottom = [...board]
              .map(({ coord, chips }) => ({
                coord,
                chips,
                center: projection.centerOf(coord),
              }))
              .sort((a, b) => a.center.y - b.center.y);
            // Bleed around the play area prevents clipping the dragged tower
            // when crossing the top row or edges of the board.
            const canvasBleed = cellSize * 2 + headroom;
            const { cells: canvasCells, floatingCells } =
              buildSortPlayAreaPolygons({
                boardCells: cellsTopToBottom.map(({ chips, center }) => ({
                  point: { x: boardLeft + center.x, y: center.y },
                  chips,
                })),
                trayCenter,
                trayChips: view.tray,
                cellSize,
                draggingTray,
                cornersAt,
                offset: { x: canvasBleed, y: canvasBleed },
              });

            drop.current = (finger) => {
              const origin = boardOrigin.current;
              if (origin === null) return;
              const coord = projection.coordAt({
                x: finger.x - origin.x,
                y: finger.y - origin.y,
              });
              const onBoard = board.some(
                (cell) => cell.coord.key() === coord.key(),
              );
              if (!onBoard) {
                triggerReject();
                setMessage((m) => m.sort.dropOnBoard);
                return;
              }
              place(coord);
            };
            const dockWidth = Math.max(
              size * 3.2,
              Math.min(playWidth, size * 4),
            );
            return (
              <View style={{ width: playWidth, height: playHeight }}>
                <View
                  pointerEvents="none"
                  style={[
                    styles.trayDock,
                    {
                      left: (playWidth - dockWidth) / 2,
                      top: trayLabelTop - 4,
                      width: dockWidth,
                      height: trayBoxHeight + PORTRAIT_LAYOUT.labelHeight + 8,
                    },
                  ]}
                />
                <View
                  pointerEvents="none"
                  style={[
                    styles.cell,
                    { left: -canvasBleed, top: -canvasBleed },
                  ]}
                >
                  <SkiaPolygonCanvas
                    width={playWidth + canvasBleed * 2}
                    height={playHeight + canvasBleed * 2}
                    cells={canvasCells}
                    floatingCells={floatingCells}
                    dragX={dragX}
                    dragY={dragY}
                    preserveOrder
                  />
                </View>
                <View
                  ref={boardRef}
                  testID="sort-board"
                  style={[
                    styles.cell,
                    {
                      left: boardLeft,
                      top: 0,
                      width: boardWidth,
                      height: boardHeight,
                    },
                  ]}
                >
                  {cellsTopToBottom.map(({ coord, chips, center }) => (
                    <View
                      key={coord.key()}
                      accessibilityLabel={
                        chips === null
                          ? t.sort.emptyCell
                          : t.sort.stack(chips.length)
                      }
                      style={[
                        styles.cell,
                        {
                          left: center.x - cellSize,
                          top: center.y - cellSize,
                          width: cellSize * 2,
                          height: cellSize * 2,
                        },
                      ]}
                    />
                  ))}
                  {cellsTopToBottom.map(({ coord, chips, center }) =>
                    chips !== null && chips.length > 0 ? (
                      <StackCountLabel
                        key={`count-${coord.key()}`}
                        left={center.x - cellSize}
                        top={
                          chipTowerTopY(center.y, chips.length, cellSize) -
                          cellSize
                        }
                        size={cellSize}
                        count={chips.length}
                      />
                    ) : null,
                  )}
                  {flight !== null && (
                    <FlyingChips
                      from={projection.centerOf(flight.from)}
                      to={projection.centerOf(flight.to)}
                      size={cellSize}
                      cornersAt={cornersAt}
                      chips={flight.chips}
                      progress={flightProgress}
                    />
                  )}
                </View>
                <Text
                  pointerEvents="none"
                  style={[
                    styles.trayLabel,
                    styles.cell,
                    {
                      top: trayLabelTop,
                      width: playWidth,
                      textAlign: 'center',
                    },
                  ]}
                >
                  {t.sort.nextStack}
                </Text>
                <GestureDetector gesture={pan}>
                  <View
                    accessibilityLabel={t.sort.nextStackHint}
                    style={[
                      styles.cell,
                      {
                        left: playWidth / 2 - size,
                        top: trayBoxTop,
                        width: size * 2,
                        height: trayBoxHeight,
                      },
                    ]}
                  />
                </GestureDetector>
                {view.tray.length > 0 && (
                  <Reanimated.View
                    pointerEvents="none"
                    style={[
                      styles.cell,
                      {
                        left: trayCenter.x - cellSize,
                        top:
                          chipTowerTopY(
                            trayCenter.y,
                            view.tray.length,
                            cellSize,
                          ) - cellSize,
                        width: cellSize * 2,
                        height: cellSize * 2,
                      },
                      trayCountStyle,
                    ]}
                  >
                    <StackCountLabel
                      left={0}
                      top={0}
                      size={cellSize}
                      count={view.tray.length}
                    />
                  </Reanimated.View>
                )}
              </View>
            );
          }}
        </BoardArea>
      </Reanimated.View>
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

/**
 * The chips of one transfer, flying from their stack to the target along a
 * small arc while `progress` goes from 0 to 1.
 */
function FlyingChips({
  from,
  to,
  size,
  chips,
  progress,
  cornersAt,
}: {
  from: BoardPoint;
  to: BoardPoint;
  size: number;
  chips: readonly number[];
  progress: Animated.Value;
  cornersAt: StackCornersAt;
}) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const headroom = chipTowerHeadroom(size);
  const width = size * 2;
  const height = size * 2 + headroom;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.cell,
        {
          left: from.x - size,
          top: from.y - size - headroom,
          width,
          height,
          transform: [
            {
              translateX: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [0, dx],
              }),
            },
            {
              translateY: progress.interpolate({
                inputRange: [0, 0.5, 1],
                outputRange: [0, dy / 2 - size * 0.6, dy],
              }),
            },
          ],
        },
      ]}
    >
      <ChipStack
        point={{ x: size, y: size + headroom }}
        size={size}
        chips={chips}
        cornersAt={cornersAt}
        showCount={false}
        width={width}
        height={height}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1 },
  screen: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: ARCILLA_COLORS.surfaceCream,
    paddingBottom: 10,
  },
  hudContainer: {
    width: '100%',
    maxWidth: 420,
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 4,
  },
  goalCard: {
    backgroundColor: ARCILLA_COLORS.surfaceCream,
    borderColor: ARCILLA_COLORS.surfaceCreamBorder,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    borderRadius: ARCILLA_GEOMETRY.statRadius,
    paddingHorizontal: 12,
    paddingVertical: 7,
    gap: 5,
  },
  goalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  goalLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: ARCILLA_COLORS.contentPrimary,
  },
  hudRow: {
    flexDirection: 'row',
    gap: 10,
  },
  hudPill: { flex: 1 },
  boardShell: {
    flex: 1,
    width: '100%',
  },
  trayDock: {
    position: 'absolute',
    backgroundColor: ARCILLA_COLORS.trayInset,
    borderColor: ARCILLA_COLORS.trayRimBottom,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderRadius: ARCILLA_GEOMETRY.trayRadius,
  },
  cell: { position: 'absolute' },
  trayLabel: {
    height: PORTRAIT_LAYOUT.labelHeight,
    fontSize: 12,
    color: ARCILLA_COLORS.contentInverse,
    fontWeight: '700',
    letterSpacing: 0.4,
    paddingTop: 2,
  },
  footer: {
    width: '100%',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    marginTop: 4,
  },
  statusChip: {
    backgroundColor: ARCILLA_COLORS.surfaceCream,
    borderColor: ARCILLA_COLORS.surfaceCreamBorder,
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 5,
    minHeight: PORTRAIT_LAYOUT.status.minHeight,
    justifyContent: 'center',
    maxWidth: 380,
  },
  status: {
    fontSize: 13,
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
