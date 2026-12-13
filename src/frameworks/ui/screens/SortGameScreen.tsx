import { originFor } from '@adapters/presentation/board/board-layout';
import type {
  BoardPoint,
  BoardProjectionFactory,
  IBoardProjection,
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
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Canvas, Group, Path, useCanvasRef } from '@shopify/react-native-skia';
import Reanimated, {
  Easing,
  interpolate,
  Extrapolation,
  useDerivedValue,
  withTiming,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BoardRewardPulse,
  GameplayRewardNotice,
  useGameplayReward,
} from '../components/GameplayRewardNotice';
import { playComboSound } from '../components/combo-sound';
import { ArcillaBackdrop } from '../components/ArcillaBackdrop';
import {
  ArcillaHeader,
  ArcillaIconButton,
  ArcillaProgressBar,
  ArcillaRestartButton,
  ArcillaStatPill,
  ArcillaGameTitle,
} from '../components/ArcillaChrome';
import {
  buildSortPlayAreaPolygons,
  sortCanvasOffset,
  chipStackPolygons,
  type StackCornersAt,
  chipColor,
  chipTowerTopY,
  StackCountLabel,
} from '../components/ColorStackCell';
import {
  GameHeaderActions,
  GamePauseLayer,
} from '../components/GamePauseLayer';
import {
  buildOrderedPolygonLayers,
  SkiaPolygonCanvas,
  type SkiaPolygonCell,
  type SkiaPolygonCanvasProps,
} from '../components/SkiaPolygonCanvas';
import { useDragReturn } from '../components/use-drag-return';
import { usePiecePickup } from '../components/use-piece-pickup';
import { usePrefersReducedMotion } from '../components/use-prefers-reduced-motion';
import { useBoardFeedbackMotion } from '../components/use-board-feedback-motion';
import {
  useLanguage,
  useLocalizedText,
  useMessages,
} from '../i18n/LanguageContext';
import { useBoardGeometry } from '../layout/use-board-geometry';
import { BoardArea } from '../layout/BoardArea';
import { PORTRAIT_LAYOUT } from '../layout/portrait-layout';
import {
  sortChipFlightWindow,
  sortFlightLayout,
} from '../layout/sort-chip-flight';
import { useGameResultOverlay } from '../navigation/game-result-overlay-context';
import type {
  GameScreen,
  GameScreenProps,
} from '../navigation/game-screen-registry';
import { useServices } from '../services/ServicesContext';
import { playPlacementHaptics } from '../components/placement-haptics';
import { arcillaCopy } from '../theme/arcilla-copy';
import {
  ARCILLA_COLORS,
  ARCILLA_GEOMETRY,
  arcillaVariantTheme,
} from '../theme/arcilla-theme';
import { BOARD_COLORS } from '../theme/board-colors';

const GAME_ID = 'hexa-sort';

/** Cell scale within its slot so beveled rims remain crisp. */
const SORT_TRAY_SCALE = 0.84;
const CELL_SCALE = ARCILLA_GEOMETRY.cellScale;

/** How long each cascade step stays on screen: animation timing only. */
const LANDING_MS = 150;
/**
 * Cell units under the board for the next stack, so the board and the tray
 * fit together (RNF-07); its label keeps `PORTRAIT_LAYOUT.labelHeight`.
 */
const SORT_TRAY_CELLS = 2;
/** How long the moved chips take to fly to their target, within a step. */
const FLY_MS = 315;
const TRAY_GAP = 14;

/** What the board shows now: a step, with the chips still in flight. */
interface ShownStep<TCoord extends ICoord> {
  readonly board: SortFrameView<TCoord>;
  readonly flight:
    | (SortTransferView<TCoord> & {
        readonly sourceCount: number;
        readonly targetCount: number;
      })
    | null;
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
 * top chip and its top run, as on the game board (#284).
 */
export const sortCellRenderer: ICellRenderer<ColorStack> = {
  look: (stack) => {
    const top = stack?.chips.at(-1);
    return top === undefined || stack === undefined
      ? { color: BOARD_COLORS.emptyCell, label: null }
      : {
          color: chipColor(top),
          label: {
            text: String(stack.topRun()),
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
            center={<ArcillaGameTitle gameId={GAME_ID} title="SORT" />}
            right={
              <ArcillaIconButton
                icon="settings"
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
        <ArcillaBackdrop gameId={GAME_ID} />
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
 * cascade steps, one at a readable cadence; in a transfer the moved chips fly from
 * their stack to the target. Then the screen tells the presenter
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
  onRestart,
}: SortGameViewProps<TCoord>) {
  const t = useMessages();
  const isSpanish = useLanguage() === 'es';
  const { audioPlayer } = useServices();
  const { reward, showReward } = useGameplayReward();
  useEffect(() => {
    if (reward?.chainStep !== undefined)
      playComboSound(audioPlayer, reward.chainStep);
  }, [audioPlayer, reward]);
  const copy = arcillaCopy(useLanguage());
  const theme = arcillaVariantTheme(GAME_ID);
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const reducedMotion = usePrefersReducedMotion();
  const { boardMotionStyle, triggerPlace, triggerReject } =
    useBoardFeedbackMotion();
  const [view, setView] = useState(() => game.view);
  const [cleared, setCleared] = useState<{
    readonly coord: TCoord;
    readonly id: number;
  } | null>(null);
  const pulseId = useRef(0);
  const [shown, setShown] = useState<ShownStep<TCoord> | null>(null);
  const flightProgress = useSharedValue(0);
  const [result, setResult] = useState<FinishGameOutput | null>(null);
  const [message, setMessage] = useLocalizedText((m) => m.sort.instructions);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [hover, setHover] = useState<{ coord: TCoord; open: boolean } | null>(
    null,
  );
  const hoverKey = useRef<string | null>(null);
  const resolveDrop = useRef<
    (delta: BoardPoint) => { coord: TCoord; open: boolean } | null
  >(() => null);
  const dragX = useSharedValue(0);
  const dragY = useSharedValue(0);
  const {
    startPickup,
    finishPickup,
    visualX,
    visualY,
    rotation,
    lift,
    pickup,
  } = usePiecePickup(dragX, dragY, reducedMotion);
  const { cancelReturn, returnTo } = useDragReturn(
    dragX,
    dragY,
    reducedMotion,
    pickup,
  );
  const [draggingTray, setDraggingTray] = useState(false);
  // Whether this drag lifted the stack: false when it began during a
  // cascade or after the game ended, so it moves and drops nothing (#293).
  const lifted = useSharedValue(false);
  const canDragShared = useSharedValue(!view.isResolving && !view.isOver);
  const trayCountStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: visualX.value },
      { translateY: visualY.value + lift.value },
    ],
  }));

  // A newly attached Android texture can miss its first paint during the fade.
  // Request the same picture once after opening, without rerendering on drag.
  const boardCanvas = useCanvasRef();
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    return navigation.addListener('transitionEnd', ({ data }) => {
      if (!data.closing) boardCanvas.current?.redraw();
    });
  }, [navigation, boardCanvas]);

  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);
  useEffect(() => clearTimers, [clearTimers]);

  const showResult = useGameResultOverlay();
  useFocusEffect(
    useCallback(() => {
      if (result !== null) {
        showResult({
          gameId: GAME_ID,
          variantName,
          levelId,
          result,
        });
      }
      // Cascade timers keep running on blur: the last one releases the lock
      // (D-22). An explicit pause releases it immediately.
    }, [levelId, showResult, result, variantName]),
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
        if (game.controls.isPaused) {
          if (timers.current.length > 0) {
            clearTimers();
            setShown(null);
            setCleared(null);
            setMessage((m) => m.sort.instructions);
          }
          return;
        }
        finish();
      }),
    [game, finish, clearTimers, setMessage],
  );

  const place = useCallback(
    (coord: TCoord) => {
      if (game.view.isResolving || game.view.isOver) return false;
      const before = game.view;
      const placement = game.place(coord);
      if (placement.kind === 'rejected') {
        triggerReject();
        setMessage((m) => game.rejectionMessage(placement.reason, m));
        return false;
      }
      triggerPlace();
      clearTimers();
      setCleared(null);
      const { steps } = placement;
      const after = game.view;
      const goals = after.goals - before.goals;
      let completed = 0;
      const celebrateColumn = () => {
        completed++;
        const last = completed === goals;
        playPlacementHaptics('reward');
        showReward({
          title:
            goals === 1
              ? isSpanish
                ? '¡Columna completada!'
                : 'Stack cleared!'
              : completed === 1
                ? isSpanish
                  ? '¡Columna completada! ×1'
                  : 'Stack cleared! ×1'
                : `Combo ×${completed}`,
          points: last ? after.score - before.score : undefined,
          accent: '#864328',
          chainStep: completed,
          durationMs: last ? 1080 : 480,
        });
      };
      const finishWithReward = () => {
        if (goals > 0 && game.view.isOver)
          timers.current.push(setTimeout(finish, 1080));
        else finish();
      };
      if (reducedMotion) {
        game.resolutionDone();
        setShown(null);
        setView(game.view);
        setMessage((m) => m.sort.instructions);
        if (goals > 0) {
          completed = goals - 1;
          celebrateColumn();
        }
        finishWithReward();
        return true;
      }
      const flightMs = steps.length > 5 ? 280 : FLY_MS;
      const pauseMs = steps.length > 5 ? 45 : 70;
      setView(game.view);
      const landing = steps[0];
      if (landing !== undefined && landing.transfer === null) {
        setShown({ board: landing.board, flight: null });
      }
      setMessage((m) => m.sort.sorting);
      const at = (ms: number, action: () => void) =>
        timers.current.push(setTimeout(action, ms));
      let cursor = 0;
      steps.forEach((step, index) => {
        const start = cursor;
        const { transfer } = step;
        const previous = steps[index - 1]?.board;
        if (transfer === null || previous === undefined) {
          at(start, () => {
            setShown({ board: step.board, flight: null });
            if (step.clearedAt !== undefined) {
              setCleared({ coord: step.clearedAt, id: ++pulseId.current });
              celebrateColumn();
            }
          });
          cursor += LANDING_MS;
          return;
        }
        const duration =
          flightMs + Math.min(385, (transfer.chips.length - 1) * 105);
        const sourceCount =
          previous.find(({ coord }) => coord.key() === transfer.from.key())
            ?.chips?.length ?? transfer.chips.length;
        const targetCount =
          previous.find(({ coord }) => coord.key() === transfer.to.key())?.chips
            ?.length ?? 0;
        at(start, () => {
          flightProgress.value = 0;
          setShown({
            board: boardInFlight(step, previous, transfer.to),
            flight: { ...transfer, sourceCount, targetCount },
          });
          flightProgress.value = withTiming(1, {
            duration,
            easing: Easing.linear,
          });
        });
        const pitches = [
          'sort-chip-low',
          'sort-chip-mid',
          'sort-chip-high',
        ] as const;
        const clicks = Math.min(transfer.chips.length, 8);
        for (let i = 0; i < clicks; i++) {
          const chip =
            clicks === 1
              ? 0
              : Math.round((i * (transfer.chips.length - 1)) / (clicks - 1));
          const { end } = sortChipFlightWindow(chip, transfer.chips.length);
          const pitch = pitches[Math.min(2, Math.floor((i * 3) / clicks))];
          if (pitch !== undefined)
            at(start + Math.round(end * duration), () =>
              audioPlayer.playEffect(pitch),
            );
        }
        at(start + duration, () =>
          setShown({ board: step.board, flight: null }),
        );
        cursor += duration + pauseMs;
      });
      at(cursor, () => {
        game.resolutionDone();
        setShown(null);
        setView(game.view);
        setMessage((m) => m.sort.instructions);
        finishWithReward();
      });
      return true;
    },
    [
      audioPlayer,
      clearTimers,
      finish,
      flightProgress,
      game,
      isSpanish,
      reducedMotion,
      showReward,
      setMessage,
      triggerPlace,
      triggerReject,
    ],
  );

  function startDrag() {
    if (game.view.isResolving || game.view.isOver) return;
    playPlacementHaptics('grab');
    cancelReturn();
    setDraggingTray(true);
  }

  function previewDrop(x: number, y: number) {
    const candidate = resolveDrop.current({ x, y });
    const key = candidate?.coord.key() ?? null;
    if (key === hoverKey.current) return;
    hoverKey.current = key;
    setHover(candidate);
  }

  function finishDrag(x: number, y: number, canceled: boolean) {
    hoverKey.current = null;
    setHover(null);
    const clear = () => {
      dragX.value = 0;
      dragY.value = 0;
      setDraggingTray(false);
    };
    if (game.view.isResolving || game.view.isOver) {
      clear();
      return;
    }
    const candidate = canceled ? null : resolveDrop.current({ x, y });
    if (candidate?.open && place(candidate.coord)) {
      clear();
      return;
    }
    if (!canceled) {
      triggerReject();
      setMessage((m) => m.sort.dropOnBoard);
    }
    returnTo({ x: 0, y: 0 }, clear);
  }

  const dragActions = useRef({ startDrag, previewDrop, finishDrag });
  useLayoutEffect(() => {
    dragActions.current = { startDrag, previewDrop, finishDrag };
    canDragShared.value = !view.isResolving && !view.isOver;
  }, [
    canDragShared,
    finishDrag,
    previewDrop,
    startDrag,
    view.isOver,
    view.isResolving,
  ]);
  const notifyStart = useCallback(() => dragActions.current.startDrag(), []);
  const notifyPreview = useCallback(
    (x: number, y: number) => dragActions.current.previewDrop(x, y),
    [],
  );
  const notifyFinish = useCallback(
    (x: number, y: number, canceled: boolean) =>
      dragActions.current.finishDrag(x, y, canceled),
    [],
  );
  const sampledX = useSharedValue(0);
  const sampledY = useSharedValue(0);
  // Always enabled (#293): turning the handler off while a cascade resolves
  // flips it in the middle of the drop, and on the web gesture-handler then
  // loses the gesture, so the stack stays in the air or never drops again.
  const pan = useMemo(
    () =>
      Gesture.Pan()
        .minDistance(2)
        .maxPointers(1)
        .onStart(() => {
          lifted.value = canDragShared.value;
          if (!lifted.value) return;
          dragX.value = 0;
          dragY.value = 0;
          startPickup(0, 0);
          sampledX.value = 0;
          sampledY.value = 0;
          scheduleOnRN(notifyStart);
        })
        .onUpdate(({ translationX, translationY }) => {
          if (!lifted.value) return;
          dragX.value = translationX;
          dragY.value = translationY;
          if (
            Math.abs(translationX - sampledX.value) +
              Math.abs(translationY - sampledY.value) >=
            8
          ) {
            sampledX.value = translationX;
            sampledY.value = translationY;
            scheduleOnRN(notifyPreview, translationX, translationY);
          }
        })
        .onEnd(({ translationX, translationY }, success) => {
          if (!lifted.value) return;
          finishPickup();
          scheduleOnRN(notifyFinish, translationX, translationY, !success);
        })
        .onFinalize(() => {
          lifted.value = false;
        }),
    [
      canDragShared,
      dragX,
      dragY,
      lifted,
      startPickup,
      finishPickup,
      notifyFinish,
      notifyPreview,
      notifyStart,
      sampledX,
      sampledY,
    ],
  );

  const board = shown?.board ?? view.board;
  const flight = shown?.flight ?? null;
  const {
    project,
    unit,
    extent: cells,
  } = useBoardGeometry(createProjection, board);
  const orderedBoard = useMemo(
    () =>
      [...board].sort(
        (a, b) => unit.centerOf(a.coord).y - unit.centerOf(b.coord).y,
      ),
    [board, unit],
  );
  // Room above the top row for the tallest tower (#249), in slot units:
  // the drawn cell is CELL_SCALE slots, and the headroom grows with it.
  const headroomSpan = chipTowerHeadroom(CELL_SCALE);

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
        center={<ArcillaGameTitle gameId={GAME_ID} title="SORT" />}
        right={
          <GameHeaderActions controls={game.controls} navigation={navigation} />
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
        <GameplayRewardNotice reward={reward} />
        <BoardArea
          extent={{
            ...boardExtent,
            height: boardExtent.height + SORT_TRAY_CELLS + headroomSpan,
          }}
          reservedHeight={PORTRAIT_LAYOUT.labelHeight + TRAY_GAP}
        >
          {({ cellSize: size, height }, availableHeight) => {
            const boardWidth = boardExtent.width * size;
            const headroom = headroomSpan * size;
            const boardHeight = boardExtent.height * size;
            const playWidth = Math.max(boardWidth, size * 2);
            const boardLeft = (playWidth - boardWidth) / 2;
            const spareHeight = Math.max(0, availableHeight - height);
            const trayLabelTop = boardHeight + spareHeight + TRAY_GAP;
            const trayBoxTop = trayLabelTop + PORTRAIT_LAYOUT.labelHeight;
            const trayBoxHeight = size * 2 + headroom;
            const playHeight = trayBoxTop + trayBoxHeight;
            const trayCenter = {
              x: playWidth / 2,
              y: trayBoxTop + size + headroom,
            };
            const origin = originFor(boardExtent, size);
            const projection = project(
              { ...origin, y: origin.y + Math.round(spareHeight * 0.65) },
              size,
            );
            const cellSize = size * CELL_SCALE;
            const cornersAt: StackCornersAt = (center, scale = 1) =>
              projection.cornersAt(center, CELL_SCALE * scale);
            // Top to bottom: a tall tower covers part of the cell above it (#249).
            const cellsTopToBottom = orderedBoard.map(
              ({ coord, chips, topRun }) => ({
                coord,
                chips,
                topRun,
                center: projection.centerOf(coord),
              }),
            );
            // Bleed around the play area prevents clipping the dragged tower
            // when crossing the top row or edges of the board.
            const bleed = sortCanvasOffset(
              windowWidth,
              playWidth,
              cellSize * 2 + headroom,
            );
            resolveDrop.current = (delta) => {
              const x = trayCenter.x + delta.x - boardLeft;
              const y = trayCenter.y + delta.y - 4;
              const coord = projection.coordAt({ x, y });
              const cell = board.find(
                (candidate) => candidate.coord.key() === coord.key(),
              );
              return cell === undefined
                ? null
                : { coord, open: cell.chips === null };
            };
            const highlight: SkiaPolygonCell | undefined =
              hover === null
                ? undefined
                : {
                    kind: 'tile',
                    corners: projection
                      .cornersOf(hover.coord, ARCILLA_GEOMETRY.tileScale)
                      .map(({ x, y }) => ({
                        x: x + boardLeft + bleed.x,
                        y: y + bleed.y,
                      })),
                    color: hover.open ? '#E9C57199' : '#A9362F44',
                    edgeColor: hover.open
                      ? ARCILLA_COLORS.goldStar
                      : '#993E3666',
                    cutback: ARCILLA_GEOMETRY.cornerCutback,
                  };
            return (
              <View style={{ width: playWidth, height: playHeight }}>
                <View
                  pointerEvents="none"
                  style={[
                    styles.trayDock,
                    {
                      left: 0,
                      top: trayLabelTop - 4,
                      width: playWidth,
                      height: trayBoxHeight + PORTRAIT_LAYOUT.labelHeight + 8,
                    },
                  ]}
                />
                <View
                  pointerEvents="none"
                  style={[styles.cell, { left: -bleed.x, top: -bleed.y }]}
                >
                  <SortCanvas
                    canvasRef={boardCanvas}
                    board={orderedBoard}
                    projection={projection}
                    boardLeft={boardLeft}
                    tray={view.tray}
                    cellSize={cellSize}
                    draggingTray={draggingTray}
                    trayCenter={trayCenter}
                    bleed={bleed}
                    width={playWidth + bleed.x * 2}
                    height={playHeight + bleed.y * 2}
                    highlight={highlight}
                    dragX={visualX}
                    dragY={visualY}
                    dragRotation={rotation}
                    dragLift={lift}
                    dragProgress={pickup}
                    dragStartScale={SORT_TRAY_SCALE}
                    dragPivot={{
                      x: trayCenter.x + bleed.x,
                      y: trayCenter.y + bleed.y,
                    }}
                    preserveOrder
                    disjointBaseCount={cellsTopToBottom.length}
                  />
                </View>
                <View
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
                  {cleared !== null && (
                    <BoardRewardPulse
                      key={cleared.id}
                      x={projection.centerOf(cleared.coord).x}
                      y={projection.centerOf(cleared.coord).y}
                      radius={cellSize * 0.64}
                    />
                  )}
                  {flight !== null && (
                    <FlyingChips
                      from={projection.centerOf(flight.from)}
                      to={projection.centerOf(flight.to)}
                      size={cellSize}
                      cornersAt={cornersAt}
                      chips={flight.chips}
                      sourceCount={flight.sourceCount}
                      targetCount={flight.targetCount}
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

// Hover changes only the highlight. Keep the board, floating stack and shadow paths.
function SortCanvas<T extends ICoord>({
  board,
  projection,
  boardLeft,
  tray,
  cellSize,
  draggingTray,
  trayCenter,
  bleed,
  ...props
}: Omit<SkiaPolygonCanvasProps, 'cells' | 'floatingCells'> & {
  board: SortFrameView<T>;
  projection: IBoardProjection<T>;
  boardLeft: number;
  tray: readonly number[];
  cellSize: number;
  draggingTray: boolean;
  trayCenter: BoardPoint;
  bleed: BoardPoint;
}) {
  const { x: trayX, y: trayY } = trayCenter;
  const { x: dx, y: dy } = bleed;
  const { cells, floatingCells } = useMemo(
    () =>
      buildSortPlayAreaPolygons({
        boardCells: board.map(({ coord, chips }) => {
          const center = projection.centerOf(coord);
          return { point: { x: boardLeft + center.x, y: center.y }, chips };
        }),
        trayCenter: { x: trayX, y: trayY },
        trayChips: tray,
        cellSize,
        draggingTray,
        cornersAt: (center, scale = 1) =>
          projection.cornersAt(center, CELL_SCALE * scale),
        offset: { x: dx, y: dy },
        trayScale: SORT_TRAY_SCALE,
      }),
    [
      board,
      projection,
      boardLeft,
      tray,
      cellSize,
      draggingTray,
      trayX,
      trayY,
      dx,
      dy,
    ],
  );
  return (
    <SkiaPolygonCanvas {...props} cells={cells} floatingCells={floatingCells} />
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
  sourceCount,
  targetCount,
}: {
  from: BoardPoint;
  to: BoardPoint;
  size: number;
  chips: readonly number[];
  progress: SharedValue<number>;
  cornersAt: StackCornersAt;
  sourceCount: number;
  targetCount: number;
}) {
  const { left, top, width, height, arcs } = sortFlightLayout(
    from,
    to,
    size,
    sourceCount,
    targetCount,
    chips.length,
  );
  const layers = new Map<
    number,
    ReturnType<typeof buildOrderedPolygonLayers>
  >();
  if (!chips.length) return null;
  return (
    <Canvas
      pointerEvents="none"
      style={{
        position: 'absolute',
        pointerEvents: 'none',
        left,
        top,
        width,
        height,
      }}
    >
      {chips.map((chip, index) => {
        const arc = arcs[index];
        if (!arc) return null;
        let paths = layers.get(chip);
        if (!paths) {
          paths = buildOrderedPolygonLayers(
            chipStackPolygons({ x: 0, y: 0 }, size, [chip], cornersAt),
          );
          layers.set(chip, paths);
        }
        return (
          <FlyingTile
            key={index}
            arc={arc}
            x={from.x - left}
            dx={to.x - from.x}
            top={top}
            progress={progress}
            paths={paths}
          />
        );
      })}
    </Canvas>
  );
}

function FlyingTile({
  arc,
  x,
  dx,
  top,
  progress,
  paths,
}: {
  arc: ReturnType<typeof sortFlightLayout>['arcs'][number];
  x: number;
  dx: number;
  top: number;
  progress: SharedValue<number>;
  paths: ReturnType<typeof buildOrderedPolygonLayers>;
}) {
  const { start, end, fromY, midY, toY } = arc;
  const transform = useDerivedValue(() => {
    const range = [start, (start + end) / 2, end];
    return [
      {
        translateX:
          x +
          interpolate(
            progress.value,
            range,
            [0, dx * 0.52, dx],
            Extrapolation.CLAMP,
          ),
      },
      {
        translateY:
          interpolate(
            progress.value,
            range,
            [fromY, midY, toY],
            Extrapolation.CLAMP,
          ) - top,
      },
    ];
  });
  return (
    <Group transform={transform}>
      {paths.map(({ path, color }, i) => (
        <Path key={i} path={path} color={color} />
      ))}
    </Group>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, backgroundColor: ARCILLA_COLORS.surfaceCream },
  screen: {
    flex: 1,
    alignItems: 'center',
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
