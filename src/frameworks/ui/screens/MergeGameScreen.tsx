import {
  Canvas,
  Group,
  Path as SkiaPath,
  Text as SkiaText,
  matchFont,
} from '@shopify/react-native-skia';
import { extentOf } from '@adapters/presentation/board/board-layout';
import type {
  IBoardProjection,
  BoardProjectionFactory,
} from '@adapters/presentation/board/board-projection';
import type { ICellRenderer } from '@adapters/presentation/board/cell-renderer';
import { resolveHexSwipeDirection } from '@adapters/presentation/hexa-merge/hex-swipe-direction';
import type {
  MergeGamePresenter,
  MergeTileTravel,
} from '@adapters/presentation/hexa-merge/merge-game-presenter';
import type { FinishGameOutput } from '@application/use-cases/finish-game';
import type { ICoord } from '@domain/engine/geometry/coord';
import type { Tile } from '@domain/variants/hexa-merge/tile';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BoardRewardPulse,
  GameplayRewardNotice,
  useGameplayReward,
} from '../components/GameplayRewardNotice';
import { playComboSound } from '../components/combo-sound';
import { ArcillaBackdrop } from '../components/ArcillaBackdrop';
import {
  ArcillaButton,
  ArcillaHeader,
  ArcillaIconButton,
  ArcillaRestartButton,
  ArcillaStatPill,
  ArcillaGameTitle,
} from '../components/ArcillaChrome';
import { playPlacementHaptics } from '../components/placement-haptics';
import {
  GameHeaderActions,
  GamePauseLayer,
} from '../components/GamePauseLayer';
import {
  buildOrderedPolygonLayers,
  SkiaPolygonCanvas,
  type SkiaPolygonCell,
} from '../components/SkiaPolygonCanvas';
import { usePrefersReducedMotion } from '../components/ReducedMotionContext';
import { useBoardFeedbackMotion } from '../components/use-board-feedback-motion';
import {
  useLanguage,
  useLocalizedText,
  useMessages,
} from '../i18n/LanguageContext';
import { BoardArea } from '../layout/BoardArea';
import { PORTRAIT_LAYOUT } from '../layout/portrait-layout';
import {
  resolveFinishOutcome,
  useGameResultOverlay,
} from '../navigation/game-result-overlay-context';
import type {
  GameScreen,
  GameScreenProps,
} from '../navigation/game-screen-registry';
import { useServices } from '../services/ServicesContext';
import { arcillaCopy } from '../theme/arcilla-copy';
import {
  ARCILLA_COLORS,
  ARCILLA_GEOMETRY,
  arcillaMergeSwatch,
  arcillaVariantTheme,
} from '../theme/arcilla-theme';
import { BOARD_COLORS } from '../theme/board-colors';

const GAME_ID = 'hexa-merge';

/** Shortest swipe distance (px) on the Merge board before it slides tiles. */
const SWIPE_MIN_DISTANCE = 6;

function tileFontFactor(value: number): number {
  if (value >= 1000) return 0.34;
  if (value >= 100) return 0.4;
  return 0.48;
}

/** Cell renderer of Hexa Merge for the menu demo (#118): the tile's colour and value. */
export const mergeCellRenderer: ICellRenderer<Tile> = {
  look: (tile) => {
    if (tile === undefined) {
      return { color: BOARD_COLORS.emptyCell, label: null };
    }
    const swatch = arcillaMergeSwatch(tile.value);
    return {
      color: swatch.face,
      label: {
        text: String(tile.value),
        color: swatch.text,
      },
    };
  },
};

interface MergeGameViewProps<TCoord extends ICoord> {
  readonly navigation: GameScreenProps['navigation'];
  readonly game: MergeGamePresenter<TCoord>;
  readonly createProjection: BoardProjectionFactory<TCoord>;
  readonly onRestart: () => void;
}

/** What the composition root gives the Hexa Merge screen (#241). */
export interface MergeGameScreenWiring<TCoord extends ICoord> {
  /**
   * Starts a game with the seed, or a random one when there is none, on the
   * board radius, or the default board when there is none.
   */
  readonly start: (
    seed?: number,
    boardRadius?: number,
  ) => MergeGamePresenter<TCoord>;
  /** The seed the admin fixed (RN-05), read before the game starts. */
  readonly loadSeed?: () => Promise<number | undefined>;
  /** The board radius the server configured (#348), read before the game starts. */
  readonly loadBoardRadius?: () => Promise<number | undefined>;
  readonly createProjection: BoardProjectionFactory<TCoord>;
}

/**
 * Factory of the passive Hexa Merge screen: it loads the seed and the board
 * radius, starts the
 * game and renders `MergeGameView`. The typed presenter stays inside this
 * closure, so the `Variant` route only sees a `GameScreen` (#241, no casts).
 */
export function mergeGameScreen<TCoord extends ICoord>({
  start,
  loadSeed,
  loadBoardRadius,
  createProjection,
}: MergeGameScreenWiring<TCoord>): GameScreen {
  return function MergeGameScreen({ navigation, route }: GameScreenProps) {
    const t = useMessages();
    const copy = arcillaCopy(useLanguage());
    const loads = loadSeed !== undefined || loadBoardRadius !== undefined;
    const [game, setGame] = useState(() => (loads ? null : start()));

    useEffect(() => {
      if (!loads) return;
      let active = true;
      // Each lookup falls back on its own, so neither blocks the game.
      void Promise.all([
        (loadSeed?.() ?? Promise.resolve(undefined)).catch(() => undefined),
        (loadBoardRadius?.() ?? Promise.resolve(undefined)).catch(
          () => undefined,
        ),
      ]).then(([seed, boardRadius]) => {
        if (active) setGame(start(seed, boardRadius));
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
            center={<ArcillaGameTitle gameId={GAME_ID} title="MERGE" />}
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
                {t.merge.starting}
              </Text>
            </View>
          </View>
        </View>
      );
    }

    return (
      <View style={styles.frame}>
        <MergeGameView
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

function MergeGameView<TCoord extends ICoord>({
  navigation,
  game,
  createProjection,
  onRestart,
}: MergeGameViewProps<TCoord>) {
  const t = useMessages();
  const isSpanish = useLanguage() === 'es';
  const { audioPlayer, loadHighScore } = useServices();
  const { reward, showReward } = useGameplayReward();
  const highScore = useRef<number | undefined>(undefined);
  const recordAnnounced = useRef(false);
  useEffect(() => {
    let active = true;
    void loadHighScore(GAME_ID).then((score) => {
      if (active) highScore.current = score;
    });
    return () => {
      active = false;
    };
  }, [loadHighScore]);
  const copy = arcillaCopy(useLanguage());
  const theme = arcillaVariantTheme(GAME_ID);
  const insets = useSafeAreaInsets();
  const { boardMotionStyle, triggerReject } = useBoardFeedbackMotion();
  const [merged, setMerged] = useState<readonly TCoord[]>([]);
  const [view, setView] = useState(() => game.view);
  const reducedMotion = usePrefersReducedMotion();
  const [travel, setTravel] = useState<
    readonly MergeTileTravel<TCoord>[] | null
  >(null);
  const travelProgress = useSharedValue(0);
  const motionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recordTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSwipe = useRef<(() => void) | null>(null);

  useEffect(
    () => () => {
      if (motionTimer.current !== null) clearTimeout(motionTimer.current);
      if (recordTimer.current !== null) clearTimeout(recordTimer.current);
    },
    [],
  );
  const [result, setResult] = useState<FinishGameOutput | null>(null);
  const [message, setMessage] = useLocalizedText((m) => m.merge.instructions);
  const runFinish = useCallback(() => {
    resolveFinishOutcome(game, setResult, () =>
      setMessage((m) => m.common.resultNotSaved),
    );
  }, [game, setMessage]);

  const showResult = useGameResultOverlay();
  useFocusEffect(
    useCallback(() => {
      if (result !== null && travel === null) {
        showResult(
          {
            gameId: GAME_ID,
            variantName: 'Hexa Merge',
            levelId: null,
            result,
          },
          result.saveFailed ? runFinish : undefined,
        );
      }
    }, [result, runFinish, showResult, travel]),
  );

  const handleSwipe = useCallback(
    function swipe(dx: number, dy: number) {
      if (game.view.isOver) return;
      const direction = resolveHexSwipeDirection(dx, dy);
      if (direction === null) return;
      if (motionTimer.current !== null) {
        pendingSwipe.current = () => swipe(dx, dy);
        return;
      }
      const previousScore = game.view.score;
      const applied = reducedMotion
        ? game.slide(direction)
          ? []
          : null
        : game.slideWithMotion(direction);
      if (applied === null) {
        triggerReject();
        setMessage((m) => m.merge.cannotMove);
        return;
      }
      setMerged([]);
      const nextView = game.view;
      setView(nextView);
      setMessage((m) => m.merge.instructions);
      const mergedCells = game.lastMergedCells;
      const { combo, sound } = game.lastMergeFeedback;
      const record =
        !recordAnnounced.current &&
        highScore.current !== undefined &&
        nextView.score > highScore.current;
      if (record) recordAnnounced.current = true;
      function celebrate() {
        playPlacementHaptics(combo >= 2 || record ? 'reward' : 'place');
        if (mergedCells.length > 0) {
          setMerged(mergedCells);
          audioPlayer.playEffect('merge-pop');
        }
        if (sound > 0) playComboSound(audioPlayer, sound);
        if (combo >= 2) {
          showReward({
            title: `Combo ×${combo}`,
            points: nextView.score - previousScore,
            accent: ARCILLA_COLORS.reward.mergeComboAccent,
          });
        }
        if (record) {
          const announceRecord = () =>
            showReward({
              title: isSpanish ? '¡Nuevo récord!' : 'New record!',
              record: true,
              accent: ARCILLA_COLORS.reward.recordAccent,
            });
          if (sound > 0 && combo < 2) {
            // A single large fusion has no combo badge to space the two sounds.
            recordTimer.current = setTimeout(announceRecord, 1100);
          } else {
            announceRecord();
          }
        }
      }
      if (reducedMotion) {
        celebrate();
      } else {
        setTravel(applied);
        travelProgress.value = 0;
        travelProgress.value = withTiming(1, {
          duration: 260,
          easing: Easing.out(Easing.cubic),
        });
        motionTimer.current = setTimeout(() => {
          const nextSwipe = pendingSwipe.current;
          pendingSwipe.current = null;
          motionTimer.current = null;
          setTravel(null);
          celebrate();
          nextSwipe?.();
        }, 265);
      }
      runFinish();
    },
    [
      audioPlayer,
      game,
      isSpanish,
      reducedMotion,
      runFinish,
      setMessage,
      showReward,
      travelProgress,
      triggerReject,
    ],
  );

  const handleUndo = useCallback(() => {
    if (!game.undo()) return;
    if (motionTimer.current !== null) clearTimeout(motionTimer.current);
    motionTimer.current = null;
    pendingSwipe.current = null;
    setTravel(null);
    setMerged([]);
    setView(game.view);
    setMessage((m) => m.merge.undone);
  }, [game, setMessage]);

  // Always enabled (#294, as #293 did for Hexa Sort): turning the handler off
  // at game over flips it in the middle of the swipe that ends the game, and
  // on the web gesture-handler can then lose the gesture. Instead, a swipe
  // after the game ends gives no feedback, and handleSwipe ignores it.
  const pan = usePanGesture({
    runOnJS: true,
    minDistance: SWIPE_MIN_DISTANCE,
    onActivate: () => {
      if (!game.view.isOver) playPlacementHaptics('grab');
    },
    onDeactivate: ({ translationX, translationY, canceled }) => {
      if (!canceled) handleSwipe(translationX, translationY);
    },
  });

  useEffect(() => {
    if (reward?.record) audioPlayer.playEffect('new-record');
  }, [audioPlayer, reward]);

  const unitProjection = createProjection({ x: 0, y: 0 }, 1);
  const extent = extentOf(
    view.board.map(({ coord }) => unitProjection.centerOf(coord)),
    PORTRAIT_LAYOUT.cellMargin,
  );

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
        center={<ArcillaGameTitle gameId={GAME_ID} title="MERGE" />}
        right={
          <GameHeaderActions controls={game.controls} navigation={navigation} />
        }
      />
      <View style={styles.hudRow}>
        <ArcillaStatPill
          icon="★"
          caption={copy.score}
          value={String(view.score)}
          accentColor={
            reward?.record
              ? ARCILLA_COLORS.reward.recordScorePill
              : theme.primaryPillStart
          }
          style={styles.hudPill}
        />
        <ArcillaStatPill
          icon="◆"
          caption={copy.moves}
          value={String(view.moveCount)}
          style={styles.hudPill}
        />
      </View>
      {/* Always takes its space, so the board does not move when it shows. */}
      <Text
        accessibilityLiveRegion="polite"
        accessibilityElementsHidden={!view.targetReached}
        importantForAccessibility={
          view.targetReached ? 'auto' : 'no-hide-descendants'
        }
        style={[styles.targetNotice, !view.targetReached && styles.hidden]}
      >
        {view.targetReached ? t.merge.targetReached : ' '}
      </Text>
      <GameplayRewardNotice reward={reward} />
      <Animated.View style={[styles.boardShell, boardMotionStyle]}>
        <BoardArea extent={extent}>
          {({ cellSize: size, width, height, origin }) => {
            const projection = createProjection(origin, size);
            const tiles =
              travel ??
              view.board.flatMap(({ coord, value }) =>
                value === null ? [] : [{ from: coord, to: coord, value }],
              );
            const canvasCells: SkiaPolygonCell[] = view.board.map(
              ({ coord }) => ({
                corners: projection.cornersOf(
                  coord,
                  ARCILLA_GEOMETRY.cellScale,
                ),
                color: BOARD_COLORS.emptyCell,
                kind: 'recess',
                cutback: ARCILLA_GEOMETRY.cornerCutback,
                rimColor: ARCILLA_COLORS.cellRim,
                edgeColor: ARCILLA_COLORS.cellEdge,
              }),
            );
            return (
              <GestureDetector gesture={pan}>
                <View testID="merge-board" style={{ width, height }}>
                  <SkiaPolygonCanvas
                    width={width}
                    height={height}
                    cells={canvasCells}
                  />
                  <Canvas
                    pointerEvents="none"
                    style={StyleSheet.flatten([
                      StyleSheet.absoluteFill,
                      { pointerEvents: 'none' },
                    ])}
                  >
                    {tiles.map(({ from, to, value }) => (
                      <MergeTileFace
                        key={from.key()}
                        projection={projection}
                        from={from}
                        to={to}
                        size={size}
                        value={value}
                        progress={travelProgress}
                      />
                    ))}
                  </Canvas>
                  {process.env.EXPO_OS === 'web' &&
                    tiles.map(({ from, to, value }) => (
                      <WebTileLabel
                        key={from.key()}
                        projection={projection}
                        from={from}
                        to={to}
                        size={size}
                        value={value}
                        progress={travelProgress}
                      />
                    ))}
                  {merged.map((coord) => {
                    const { x, y } = projection.centerOf(coord);
                    return (
                      <BoardRewardPulse
                        key={coord.key()}
                        x={x}
                        y={y}
                        radius={size * 0.64}
                      />
                    );
                  })}
                </View>
              </GestureDetector>
            );
          }}
        </BoardArea>
      </Animated.View>
      <View style={styles.actions}>
        <ArcillaButton
          label={t.common.undo}
          tone="cream"
          disabled={!view.canUndo}
          onPress={handleUndo}
        />
      </View>
      <Text style={styles.hint}>{copy.swipeHint}</Text>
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

interface MergeTileProps<TCoord extends ICoord> {
  readonly projection: IBoardProjection<TCoord>;
  readonly from: TCoord;
  readonly to: TCoord;
  readonly size: number;
  readonly value: number;
  readonly progress: SharedValue<number>;
}

const MERGE_TILE_SCALE = 0.86;

function MergeTileFace<TCoord extends ICoord>({
  projection,
  from,
  to,
  size,
  value,
  progress,
}: MergeTileProps<TCoord>) {
  const start = projection.centerOf(from);
  const target = projection.centerOf(to);
  const dx = target.x - start.x;
  const dy = target.y - start.y;
  const transform = useDerivedValue(() => [
    { translateX: dx * progress.value },
    { translateY: dy * progress.value },
  ]);
  const swatch = arcillaMergeSwatch(value);
  const layers = buildOrderedPolygonLayers([
    {
      corners: projection.cornersOf(from, MERGE_TILE_SCALE),
      color: swatch.face,
      kind: 'tile',
      edgeColor: swatch.side,
      highlightColor: swatch.highlight,
      sideColor: swatch.side,
      sideDepth: size * 0.09,
    },
  ]);
  const fontSize = Math.max(12, Math.round(size * tileFontFactor(value)));
  return (
    <Group transform={transform}>
      {layers.map(({ path, color }, index) => (
        <SkiaPath key={index} path={path} color={color} />
      ))}
      {process.env.EXPO_OS !== 'web' && (
        <NativeTileLabel
          x={start.x}
          y={start.y}
          fontSize={fontSize}
          value={value}
        />
      )}
    </Group>
  );
}

// CanvasKit cannot match system fonts on the web. Move the browser text
// with the same shared progress as its polygon.
function WebTileLabel<TCoord extends ICoord>({
  projection,
  from,
  to,
  size,
  value,
  progress,
}: MergeTileProps<TCoord>) {
  const start = projection.centerOf(from);
  const end = projection.centerOf(to);
  const motion = useAnimatedStyle(() => ({
    transform: [
      { translateX: (end.x - start.x) * progress.value },
      { translateY: (end.y - start.y) * progress.value },
    ],
  }));
  return (
    <Animated.Text
      style={[
        {
          position: 'absolute',
          pointerEvents: 'none',
          textAlign: 'center',
          fontWeight: 'bold',
          color: arcillaMergeSwatch(value).text,
          left: start.x - size,
          top: start.y - size,
          width: 2 * size,
          lineHeight: 2 * size,
          fontSize: Math.max(12, Math.round(size * tileFontFactor(value))),
        },
        motion,
      ]}
    >
      {value}
    </Animated.Text>
  );
}

function NativeTileLabel({
  x,
  y,
  fontSize,
  value,
}: {
  x: number;
  y: number;
  fontSize: number;
  value: number;
}) {
  const font = useMemo(
    () => matchFont({ fontFamily: 'sans-serif', fontSize, fontWeight: 'bold' }),
    [fontSize],
  );
  const label = String(value);
  const labelBounds = font.measureText(label);
  return (
    <SkiaText
      text={label}
      font={font}
      color={arcillaMergeSwatch(value).text}
      x={x - labelBounds.x - labelBounds.width / 2}
      y={y - labelBounds.y - labelBounds.height / 2}
    />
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
  hudRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 18,
    marginBottom: 4,
    width: '100%',
    maxWidth: 420,
  },
  hudPill: { flex: 1 },
  hidden: { opacity: 0 },
  targetNotice: {
    fontSize: 13,
    fontWeight: '800',
    color: ARCILLA_COLORS.badgeDark,
    backgroundColor: ARCILLA_COLORS.goldStar,
    borderColor: ARCILLA_COLORS.goldStarBorder,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 4,
    overflow: 'hidden',
  },
  boardShell: {
    flex: 1,
    width: '100%',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 6,
    marginBottom: 4,
  },
  hint: {
    fontSize: 12,
    fontWeight: '600',
    color: ARCILLA_COLORS.contentSecondary,
    marginBottom: 4,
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
