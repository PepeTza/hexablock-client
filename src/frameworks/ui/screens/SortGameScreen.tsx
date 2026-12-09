import { extentOf, originFor } from '@adapters/presentation/board/board-layout';
import type {
  BoardPoint,
  BoardProjectionFactory,
} from '@adapters/presentation/board/board-projection';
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
import type {
  GameScreen,
  GameScreenProps,
} from '../navigation/game-screen-registry';
import { useLocalizedText, useMessages } from '../i18n/LanguageContext';
import { PORTRAIT_LAYOUT } from '../layout/portrait-layout';
import { BoardArea } from '../layout/BoardArea';
import type { ICellRenderer } from '@adapters/presentation/board/cell-renderer';
import type { ColorStack } from '@domain/variants/hexa-sort/color-stack';
import { BOARD_COLORS } from '../theme/board-colors';

/** A drawn cell is a little smaller than its slot, so cells show a gap. */
const CELL_SCALE = 0.92;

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
}

/**
 * Cell renderer of Hexa Sort for the menu demo (#118): the colour of the
 * top chip and its top run, as on the game board (#284).
 */
export const sortCellRenderer: ICellRenderer<ColorStack> = {
  look: (stack) => {
    const top = stack?.chips.at(-1);
    return top === undefined || stack === undefined
      ? { color: BOARD_COLORS.emptyCell, label: null }
      : {
          color: chipColor(top),
          label: { text: String(stack.topRun()), color: '#ffffff' },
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

    return game === null || levelId === null ? (
      <Text accessibilityLiveRegion="polite">
        {levelId === null
          ? t.sort.chooseLevel
          : waiting === 'unavailable'
            ? t.sort.levelUnavailable
            : t.sort.starting}
      </Text>
    ) : (
      <View style={styles.frame}>
        <SortGameView
          navigation={navigation}
          variantName={route.params.name}
          levelId={levelId}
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

/**
 * The player drags the tray stack onto a cell. Each placement is shown as its
 * cascade steps, one every `FRAME_MS`; in a transfer the moved chips fly from
 * their stack to the target (`FLY_MS`). Then the screen tells the presenter
 * the resolution was shown (D-22). While a cascade is on screen (RN-06), or
 * once the game is over, the next stack cannot be lifted or dropped, and
 * the session rejects moves too; the gesture itself stays enabled (#293).
 * The drag uses
 * `react-native-gesture-handler`, which also works on the web build (D-24).
 */
function SortGameView<TCoord extends ICoord>({
  navigation,
  variantName,
  levelId,
  game,
  createProjection,
}: SortGameViewProps<TCoord>) {
  const t = useMessages();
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
  // Whether this drag lifted the stack: false when it began during a
  // cascade or after the game ended, so it moves and drops nothing (#293).
  const lifted = useRef(false);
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
          gameId: 'hexa-sort',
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
  }, [game]);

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
        setMessage((m) => game.rejectionMessage(placement.reason, m));
        return;
      }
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
    [finish, flightProgress, game],
  );

  // Always enabled (#293): turning the handler off while a cascade resolves
  // flips it in the middle of the drop, and on the web gesture-handler then
  // loses the gesture, so the stack stays in the air or never drops again.
  // Instead, the stack is not lifted or dropped while resolving or over.
  const pan = usePanGesture({
    runOnJS: true,
    onActivate: () => {
      lifted.current = !game.view.isResolving && !game.view.isOver;
      if (!lifted.current) return;
      setDraggingTray(true);
      boardRef.current?.measureInWindow((x, y) => {
        boardOrigin.current = { x, y };
      });
    },
    onUpdate: ({ translationX, translationY }) => {
      if (!lifted.current) return;
      dragX.value = translationX;
      dragY.value = translationY;
    },
    onDeactivate: ({ absoluteX, absoluteY, canceled }) => {
      if (lifted.current && !canceled) {
        drop.current({ x: absoluteX, y: absoluteY });
      }
    },
    onFinalize: () => {
      lifted.current = false;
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

  return (
    <View style={styles.screen}>
      <View style={styles.stats}>
        <Text accessibilityRole="header" style={styles.score}>
          {t.sort.goals(view.goals, view.goalTarget)}
        </Text>
        <Text style={styles.detail}>{t.common.score(view.score)}</Text>
        <Text style={styles.detail}>{t.common.moves(view.moveCount)}</Text>
      </View>
      {/* The board and, under it, the next stack (with its own tower room)
          share the measured space; the label keeps its pixel height. */}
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
            .map(({ coord, chips, topRun }) => ({
              coord,
              chips,
              topRun,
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
            if (game.view.isResolving || game.view.isOver) return;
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
              setMessage((m) => m.sort.dropOnBoard);
              return;
            }
            place(coord);
          };
          return (
            <View style={{ width: playWidth, height: playHeight }}>
              <View
                pointerEvents="none"
                style={[styles.cell, { left: -canvasBleed, top: -canvasBleed }]}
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
                {cellsTopToBottom.map(({ coord, chips, topRun, center }) => (
                  <View
                    key={coord.key()}
                    accessibilityLabel={
                      chips === null
                        ? t.sort.emptyCell
                        : t.sort.stack(chips.length, topRun)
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
                {cellsTopToBottom.map(({ coord, chips, topRun, center }) =>
                  chips !== null && chips.length > 0 ? (
                    <StackCountLabel
                      key={`count-${coord.key()}`}
                      left={center.x - cellSize}
                      top={
                        chipTowerTopY(center.y, chips.length, cellSize) -
                        cellSize
                      }
                      size={cellSize}
                      count={topRun}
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
                  { top: trayLabelTop, width: playWidth, textAlign: 'center' },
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
    paddingTop: PORTRAIT_LAYOUT.topInset,
    backgroundColor: '#f4f7fb',
  },
  stats: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 16,
    marginBottom: 8,
  },
  score: { fontSize: 22, color: '#17243c', fontWeight: '700' },
  detail: {
    fontSize: 15,
    color: '#465671',
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  cell: { position: 'absolute' },
  trayLabel: {
    height: PORTRAIT_LAYOUT.labelHeight,
    fontSize: 14,
    color: '#465671',
    fontWeight: '600',
  },
  status: {
    minHeight: PORTRAIT_LAYOUT.status.minHeight,
    fontSize: 15,
    color: '#465671',
    paddingHorizontal: 16,
    marginTop: 8,
    textAlign: 'center',
  },
});
