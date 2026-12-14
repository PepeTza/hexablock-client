import type { GameResultViewModel } from '@adapters/presentation/game-result/game-result-view-model';
import {
  Canvas,
  Group,
  LinearGradient,
  RadialGradient,
  Rect,
  Path,
  vec,
} from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useGameFrame } from '../layout/use-game-frame';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { ArcillaButton, ArcillaGameTitle } from '../components/ArcillaChrome';
import { usePrefersReducedMotion } from '../components/ReducedMotionContext';
import { useLanguage, useMessages } from '../i18n/LanguageContext';
import { ARCILLA_COLORS, ARCILLA_MOTION } from '../theme/arcilla-theme';

/** Props for the passive `GameResultView`. */
export interface GameResultViewProps {
  readonly viewModel: GameResultViewModel;
  readonly gameId?: string;
  readonly stars?: number | null;
  readonly onRetry: () => void;
  readonly onNextLevel: (nextLevelId: string) => void;
  readonly score: number;
  readonly onStarRevealed: (index: number) => void;
  readonly onBackToMenu: () => void;
  readonly onOpenLeaderboard: () => void;
  readonly onRetrySave?: () => void;
}

const STAR_SHAPE =
  'M27 7 Q29 3 31 7 L37 19 L51 21 Q55 22 52 25 L42 35 L44 48 Q45 53 41 51 L29 45 L17 51 Q13 53 14 48 L16 35 L6 25 Q3 22 7 21 L21 19 Z';

function VictoryStars({
  earnedStars,
  onStarRevealed,
}: {
  readonly earnedStars: number;
  readonly onStarRevealed: (index: number) => void;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const [revealed, setRevealed] = useState(0);
  useEffect(() => {
    if (reducedMotion) {
      if (earnedStars === 0) return;
      // Every star shows at once, so one cue plays: the one of the last star
      // earned, so three stars still sound different from one (#341).
      const timer = setTimeout(() => {
        setRevealed(earnedStars);
        onStarRevealed(earnedStars - 1);
      }, 0);
      return () => clearTimeout(timer);
    }
    const delays = ARCILLA_MOTION.starRevealDelaysMs;
    const timers = delays.slice(0, earnedStars).map((delay, index) =>
      setTimeout(() => {
        setRevealed(index + 1);
        onStarRevealed(index);
      }, delay),
    );
    return () => timers.forEach(clearTimeout);
  }, [earnedStars, onStarRevealed, reducedMotion]);
  const progress = useSharedValue(reducedMotion ? 1 : 0);
  useEffect(() => {
    progress.value = reducedMotion
      ? 1
      : withTiming(1, {
          duration: ARCILLA_MOTION.starRevealMs,
          easing: Easing.out(Easing.cubic),
        });
  }, [progress, reducedMotion]);

  const motion = useAnimatedStyle(() => ({
    opacity: 0.55 + 0.45 * progress.value,
    transform: [{ scale: 0.85 + 0.15 * progress.value }],
  }));

  return (
    <Animated.View style={motion}>
      <Canvas style={styles.starArt} pointerEvents="none">
        <Path
          path="M11 15 Q16 14 17 8 Q18 14 23 15 Q18 16 17 22 Q16 16 11 15Z M160 16 Q166 15 168 7 Q170 15 176 16 Q170 18 168 25 Q166 18 160 16Z M144 78 Q148 77 149 72 Q150 77 154 78 Q150 79 149 84 Q148 79 144 78Z"
          color={ARCILLA_COLORS.result.starGlow}
        />
        {[0, 1, 2].map((index) => {
          const center = index === 1;
          const revealOrder =
            earnedStars === 3 ? index : center ? 0 : index === 0 ? 1 : 2;
          const earned = (reducedMotion ? earnedStars : revealed) > revealOrder;
          return (
            <Group
              key={index}
              opacity={earned ? 1 : 0.28}
              transform={[
                { translateX: center ? 53 : index === 0 ? 0 : 141 },
                { translateY: center ? 0 : 27 },
                { scale: center ? 1.55 : 0.91 },
              ]}
            >
              <Path
                path={STAR_SHAPE}
                color={ARCILLA_COLORS.goldStarBorder}
                style="stroke"
                strokeWidth={5}
                strokeJoin="round"
              />
              <Path
                path={STAR_SHAPE}
                color={
                  earned ? ARCILLA_COLORS.goldStar : ARCILLA_COLORS.mutedStar
                }
              >
                {earned && (
                  <LinearGradient
                    start={vec(14, 8)}
                    end={vec(39, 49)}
                    colors={[
                      ARCILLA_COLORS.result.starFaceTop,
                      ARCILLA_COLORS.result.starFaceMiddle,
                      ARCILLA_COLORS.result.starFaceBottom,
                    ]}
                  />
                )}
              </Path>
              {earned && (
                <Path
                  path="M23 22 L29 10 L34 22 M12 24 L21 23"
                  style="stroke"
                  color={ARCILLA_COLORS.result.starOutline}
                  strokeWidth={2}
                  strokeCap="round"
                />
              )}
            </Group>
          );
        })}
      </Canvas>
    </Animated.View>
  );
}

function ResultScore({
  score,
  countUp,
}: {
  readonly score: number;
  readonly countUp: boolean;
}) {
  const t = useMessages();
  const reducedMotion = usePrefersReducedMotion();
  const animate = countUp && !reducedMotion;
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    if (!animate || score <= 0) return;
    const started = performance.now();
    const timer = setInterval(() => {
      const progress = Math.min(
        1,
        Math.max(
          0,
          performance.now() - started - ARCILLA_MOTION.resultScoreDelayMs,
        ) / ARCILLA_MOTION.resultScoreCountUpMs,
      );
      setDisplay(Math.round(score * (1 - (1 - progress) ** 3)));
      if (progress === 1) clearInterval(timer);
    }, ARCILLA_MOTION.resultScoreTickMs);
    return () => clearInterval(timer);
  }, [animate, score]);
  return (
    <Text accessibilityLabel={t.common.score(score)} style={styles.scoreLabel}>
      🏆 {t.common.score(animate ? display : score)}
    </Text>
  );
}

/**
 * Passive view (Humble View): renders the victory or defeat outcome, final
 * score, optional seed/stars/record/warning labels and post-game actions
 * without holding business or navigation logic (RF-16, CU-07).
 */
export function GameResultView({
  viewModel,
  gameId = 'hexa-lines',
  stars,
  onRetry,
  onNextLevel,
  score,
  onStarRevealed,
  onBackToMenu,
  onOpenLeaderboard,
  onRetrySave,
}: GameResultViewProps) {
  const t = useMessages();
  const language = useLanguage();
  const title = viewModel.title.replace(/^¡|!$/g, '');
  const { nextLevelId } = viewModel;
  const isVictory = viewModel.outcome === 'victory';
  const hasStars = stars !== null && stars !== undefined;
  const earnedStars = hasStars ? Math.max(0, Math.min(3, stars)) : 0;
  const { width, height } = useGameFrame();
  const insets = useSafeAreaInsets();
  const burstX = width / 2;
  const burstY = height * 0.43;
  const rays = Array.from({ length: 15 }, (_, index) => {
    const a = (index * Math.PI * 2) / 15;
    const b = a + 0.14;
    return `M${burstX} ${burstY} L${burstX + Math.cos(a) * height} ${burstY + Math.sin(a) * height} L${burstX + Math.cos(b) * height} ${burstY + Math.sin(b) * height} Z`;
  }).join(' ');

  return (
    <View style={styles.root}>
      <Canvas
        style={StyleSheet.flatten([
          StyleSheet.absoluteFill,
          { pointerEvents: 'none' },
        ])}
        pointerEvents="none"
      >
        <Rect x={0} y={0} width={width} height={height}>
          <LinearGradient
            start={vec(0, 0)}
            end={vec(0, height)}
            colors={
              isVictory
                ? [
                    ARCILLA_COLORS.result.victoryBackdropTop,
                    ARCILLA_COLORS.result.victoryBackdropMiddle,
                    ARCILLA_COLORS.result.victoryBackdropBottom,
                  ]
                : [
                    ARCILLA_COLORS.result.defeatBackdropTop,
                    ARCILLA_COLORS.result.defeatBackdropMiddle,
                    ARCILLA_COLORS.result.defeatBackdropBottom,
                  ]
            }
          />
        </Rect>
        <Path path={rays}>
          <RadialGradient
            c={vec(burstX, burstY)}
            r={width * 0.75}
            colors={
              isVictory
                ? [
                    ARCILLA_COLORS.result.victoryRaysCentre,
                    ARCILLA_COLORS.result.victoryRaysEdge,
                  ]
                : [
                    ARCILLA_COLORS.result.defeatRaysCentre,
                    ARCILLA_COLORS.result.defeatRaysEdge,
                  ]
            }
          />
        </Path>
        <Rect x={0} y={0} width={width} height={height}>
          <RadialGradient
            c={vec(burstX, burstY)}
            r={width * 0.56}
            colors={
              isVictory
                ? [
                    ARCILLA_COLORS.result.victoryBurstCentre,
                    ARCILLA_COLORS.result.victoryBurstEdge,
                  ]
                : [
                    ARCILLA_COLORS.result.defeatBurstCentre,
                    ARCILLA_COLORS.result.defeatBurstEdge,
                  ]
            }
          />
        </Rect>
      </Canvas>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.container,
          { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 18 },
        ]}
      >
        <View style={styles.badge}>
          <ArcillaGameTitle
            compact
            gameId={gameId}
            title={viewModel.variantName.replace(/^Hexa\s+/i, '').toUpperCase()}
          />
        </View>
        <Text
          accessibilityRole="header"
          style={[
            styles.title,
            isVictory ? styles.victoryTitle : styles.defeatTitle,
          ]}
        >
          {language === 'es' ? `¡${title}!` : `${title}!`}
        </Text>

        {viewModel.newRecordLabel !== null && (
          <View style={styles.recordPill}>
            <Text style={styles.recordLabel}>{viewModel.newRecordLabel}</Text>
          </View>
        )}

        <View style={isVictory ? styles.showcaseCard : styles.defeatShowcase}>
          {!isVictory && <DefeatEmblem />}
          {isVictory && hasStars && (
            <View style={styles.starsSection}>
              <View style={styles.starsRow}>
                <ResultLaurel />
                <VictoryStars
                  earnedStars={earnedStars}
                  onStarRevealed={onStarRevealed}
                />
                <ResultLaurel mirrored />
              </View>
              {viewModel.starsLabel !== null && (
                <Text style={styles.starsCaption}>{viewModel.starsLabel}</Text>
              )}
            </View>
          )}
          {isVictory && !hasStars && (
            <View style={styles.starsRow}>
              <ResultLaurel />
              <ResultLaurel mirrored />
            </View>
          )}
        </View>

        <View style={styles.summaryCard}>
          <ResultScore score={score} countUp={isVictory} />
          {isVictory && viewModel.seedLabel !== null && (
            <Text style={styles.seedLabel}>{viewModel.seedLabel}</Text>
          )}
        </View>

        {viewModel.warningLabel !== null && (
          <View style={styles.warningBanner}>
            <Text accessibilityRole="alert" style={styles.warningLabel}>
              {viewModel.warningLabel}
            </Text>
            {onRetrySave !== undefined && (
              <ArcillaButton
                label={t.gameResult.retrySave}
                tone="cream"
                onPress={onRetrySave}
              />
            )}
          </View>
        )}

        <View style={styles.actions}>
          {nextLevelId !== null ? (
            <ArcillaButton
              label={t.gameResult.nextLevel}
              leading="▶"
              accentColor={ARCILLA_COLORS.result.primaryAction}
              style={styles.primaryAction}
              onPress={() => onNextLevel(nextLevelId)}
            />
          ) : (
            <ArcillaButton
              label={t.gameResult.retry}
              leading="↻"
              accentColor={ARCILLA_COLORS.result.primaryAction}
              style={styles.primaryAction}
              onPress={onRetry}
            />
          )}

          <View style={styles.pairedActions}>
            {nextLevelId !== null && (
              <View style={styles.pairedAction}>
                <ArcillaButton
                  label={t.gameResult.retry}
                  leading="↻"
                  tone="cream"
                  style={styles.compactAction}
                  onPress={onRetry}
                />
              </View>
            )}
            <View style={styles.pairedAction}>
              <ArcillaButton
                label={t.gameResult.leaderboard}
                leading="▥"
                tone="cream"
                style={styles.compactAction}
                onPress={onOpenLeaderboard}
              />
            </View>
          </View>
          <ArcillaButton
            label={t.gameResult.mainMenu}
            leading="⌂"
            tone="dark"
            style={styles.menuAction}
            onPress={onBackToMenu}
          />
        </View>
        {!isVictory && viewModel.seedLabel !== null && (
          <Text style={styles.defeatSeed}>{viewModel.seedLabel}</Text>
        )}
      </ScrollView>
    </View>
  );
}

function DefeatEmblem() {
  const face = 'M80 8 L120 30 L120 76 L80 99 L40 76 L40 30 Z';
  const cracks =
    'M79 9 L86 25 L79 37 L86 46 L74 62 L78 76 L74 95 M86 46 L101 43 L107 33 L120 30 M74 62 L58 62 L49 70 L40 69 M78 76 L94 83 L102 86';
  return (
    <Canvas style={styles.defeatArt} pointerEvents="none">
      <Path
        path="M80 13 L123 34 L123 81 L80 106 L37 82 L37 35 Z"
        color={ARCILLA_COLORS.result.defeatEmblemShadow}
      />
      <Path
        path="M80 12 L122 32 L122 78 L80 103 L38 78 L38 32 Z"
        color={ARCILLA_COLORS.result.defeatEmblemRim}
      />
      <Path path={face}>
        <LinearGradient
          start={vec(50, 13)}
          end={vec(109, 87)}
          colors={[
            ARCILLA_COLORS.result.defeatEmblemFaceTop,
            ARCILLA_COLORS.result.defeatEmblemFaceMiddle,
            ARCILLA_COLORS.result.defeatEmblemFaceBottom,
          ]}
        />
      </Path>
      <Path
        path="M42 73 L42 31 L80 10 L118 31 M44 75 L80 95 L117 74"
        color={ARCILLA_COLORS.result.defeatEmblemHighlight}
        style="stroke"
        strokeWidth={1.8}
        opacity={0.68}
      />
      <Group transform={[{ translateY: 1.6 }]}>
        <Path
          path={cracks}
          color={ARCILLA_COLORS.result.defeatEmblemCrackLight}
          style="stroke"
          strokeWidth={3.4}
        />
      </Group>
      <Path
        path={cracks}
        color={ARCILLA_COLORS.result.defeatEmblemCrack}
        style="stroke"
        strokeWidth={2.6}
        strokeJoin="round"
        strokeCap="round"
      />
      <Path
        path="M18 93 L28 84 L38 92 L35 98 L24 101 Z M122 98 L132 87 L143 92 L140 99 L128 103 Z M42 104 L48 100 L54 104 L52 109 L44 110 Z M112 106 L118 102 L125 104 L123 109 L115 111 Z"
        color={ARCILLA_COLORS.result.defeatShardShadow}
      />
      <Path path="M18 92 L28 84 L38 92 L26 97 Z M122 96 L132 87 L143 92 L133 98 Z M42 104 L48 100 L54 104 L48 107 Z M112 106 L118 102 L125 104 L119 108 Z">
        <LinearGradient
          start={vec(0, 83)}
          end={vec(0, 112)}
          colors={[
            ARCILLA_COLORS.result.defeatShardTop,
            ARCILLA_COLORS.result.defeatShardBottom,
          ]}
        />
      </Path>
    </Canvas>
  );
}

function ResultLaurel({ mirrored = false }: { readonly mirrored?: boolean }) {
  return (
    <View
      pointerEvents="none"
      style={mirrored ? styles.laurelMirrored : undefined}
    >
      <Canvas pointerEvents="none" style={styles.laurel}>
        <Path
          path="M28 68 Q6 55 9 27 Q10 15 18 7"
          color={ARCILLA_COLORS.result.laurelStem}
          style="stroke"
          strokeWidth={1.6}
          strokeCap="round"
        />
        <Path
          path="M15 16 Q14 7 22 3 Q23 12 15 16Z M10 28 Q2 21 7 13 Q14 19 10 28Z M10 39 Q1 35 2 26 Q11 29 10 39Z M13 51 Q3 50 2 41 Q11 43 13 51Z M19 60 Q9 61 5 53 Q14 52 19 60Z M27 68 Q17 71 12 64 Q22 62 27 68Z M11 31 Q12 21 21 19 Q21 28 11 31Z M13 44 Q14 34 23 32 Q24 40 13 44Z M18 56 Q19 46 27 44 Q27 53 18 56Z"
          color={ARCILLA_COLORS.result.laurelLeaf}
        />
      </Canvas>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ARCILLA_COLORS.result.background },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 22,
    gap: 12,
  },
  badge: { alignItems: 'center', paddingBottom: 6 },
  title: {
    fontSize: 38,
    fontWeight: '900',
    textAlign: 'center',
    color: ARCILLA_COLORS.headingFace,
    textShadowColor: ARCILLA_COLORS.headingEdge,
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 2,
  },
  victoryTitle: {
    color: ARCILLA_COLORS.headingFace,
  },
  defeatTitle: {
    color: ARCILLA_COLORS.surfaceCream,
  },
  recordPill: {
    alignSelf: 'center',
    backgroundColor: ARCILLA_COLORS.goldStar,
    borderColor: ARCILLA_COLORS.goldStarBorder,
    borderWidth: 2,
    borderBottomWidth: 3,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  recordLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: ARCILLA_COLORS.badgeDark,
  },
  showcaseCard: {
    minHeight: 115,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 10,
  },
  defeatArt: { width: 160, height: 114, pointerEvents: 'none' },
  primaryAction: { minHeight: 54 },
  menuAction: {
    backgroundColor: ARCILLA_COLORS.result.menuActionFace,
    borderColor: ARCILLA_COLORS.result.menuActionBorder,
    borderWidth: 1.5,
    borderBottomWidth: 3,
  },
  pairedActions: { flexDirection: 'row', gap: 8 },
  pairedAction: { flex: 1 },
  compactAction: { paddingHorizontal: 6 },
  defeatShowcase: { alignItems: 'center', justifyContent: 'center' },
  defeatSeed: {
    textAlign: 'center',
    color: ARCILLA_COLORS.result.defeatSeed,
    fontSize: 11,
    fontWeight: '600',
  },
  starsSection: {
    alignItems: 'center',
    gap: 6,
  },
  starsRow: {
    flexDirection: 'row',
    gap: 5,
    alignItems: 'center',
  },
  laurel: { width: 32, height: 74, pointerEvents: 'none' },
  laurelMirrored: { transform: [{ scaleX: -1 }] },
  starArt: { width: 193, height: 86, pointerEvents: 'none' },
  starsCaption: {
    fontSize: 14,
    fontWeight: '700',
    color: ARCILLA_COLORS.contentInverse,
  },
  summaryCard: {
    alignSelf: 'center',
    minWidth: '57%',
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 22,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: ARCILLA_COLORS.surfaceCreamBorder,
    backgroundColor: ARCILLA_COLORS.surfaceCream,
    alignItems: 'center',
    gap: 6,
  },
  scoreLabel: {
    fontSize: 22,
    fontWeight: '800',
    color: ARCILLA_COLORS.contentPrimary,
    fontVariant: ['tabular-nums'],
  },
  seedLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: ARCILLA_COLORS.contentSecondary,
  },
  warningBanner: {
    padding: 12,
    gap: 8,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: ARCILLA_COLORS.goldStarBorder,
    backgroundColor: ARCILLA_COLORS.surfaceCreamWarm,
  },
  warningLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: ARCILLA_COLORS.contentPrimary,
    textAlign: 'center',
  },
  actions: {
    marginTop: 4,
    gap: 9,
  },
});
