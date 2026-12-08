import type { BoardPoint } from '@adapters/presentation/board/board-projection';
import type { GameResultViewModel } from '@adapters/presentation/game-result/game-result-view-model';
import { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { ArcillaBackdrop } from '../components/ArcillaBackdrop';
import {
  ArcillaButton,
  ArcillaHeader,
  ArcillaIconButton,
  ArcillaWordmark,
} from '../components/ArcillaChrome';
import { SkiaPolygonCanvas } from '../components/SkiaPolygonCanvas';
import { useMessages } from '../i18n/LanguageContext';
import {
  ARCILLA_COLORS,
  ARCILLA_GEOMETRY,
  ARCILLA_MOTION,
  arcillaTileAt,
  arcillaVariantTheme,
} from '../theme/arcilla-theme';

const UNIT_HEX: readonly BoardPoint[] = [
  { x: 1, y: 0 },
  { x: 0.5, y: 0.866 },
  { x: -0.5, y: 0.866 },
  { x: -1, y: 0 },
  { x: -0.5, y: -0.866 },
  { x: 0.5, y: -0.866 },
];

function emblemCorners(cx: number, cy: number, radius: number) {
  return UNIT_HEX.map(({ x, y }) => ({
    x: cx + x * radius,
    y: cy + y * radius,
  }));
}

/** Props for the passive `GameResultView`. */
export interface GameResultViewProps {
  readonly viewModel: GameResultViewModel;
  readonly gameId?: string;
  readonly stars?: number | null;
  readonly onRetry: () => void;
  readonly onNextLevel: (nextLevelId: string) => void;
  readonly onNewGame: () => void;
  readonly onBackToMenu: () => void;
  readonly onOpenLeaderboard: () => void;
  readonly onOpenSettings?: () => void;
}

function RevealStar({
  index,
  earned,
}: {
  readonly index: number;
  readonly earned: boolean;
}) {
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(earned && !reducedMotion ? 0 : 1);

  useEffect(() => {
    if (!earned || reducedMotion) {
      progress.value = 1;
      return;
    }
    progress.value = withDelay(
      index * ARCILLA_MOTION.starStaggerMs,
      withTiming(1, {
        duration: ARCILLA_MOTION.starRevealMs,
        easing: Easing.out(Easing.cubic),
      }),
    );
  }, [earned, index, progress, reducedMotion]);

  const starStyle = useAnimatedStyle(() => ({
    opacity: earned ? 0.3 + 0.7 * progress.value : 0.28,
    transform: [
      { scale: earned ? 0.65 + 0.35 * progress.value : 0.9 },
      { translateY: earned ? (1 - progress.value) * 8 : 0 },
    ],
  }));

  return (
    <Animated.View style={[styles.starWrap, starStyle]}>
      <Text
        accessible={false}
        style={[
          styles.starGlyph,
          earned ? styles.starEarned : styles.starMuted,
        ]}
      >
        ★
      </Text>
    </Animated.View>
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
  onNewGame,
  onBackToMenu,
  onOpenLeaderboard,
  onOpenSettings,
}: GameResultViewProps) {
  const t = useMessages();
  const theme = arcillaVariantTheme(gameId);
  const { nextLevelId } = viewModel;
  const isVictory = viewModel.outcome === 'victory';
  const swatch = arcillaTileAt(isVictory ? 2 : 0);
  const earnedStars = Math.max(0, Math.min(3, stars ?? 0));

  return (
    <View style={styles.root}>
      <ArcillaBackdrop gameId={gameId} />
      <ArcillaHeader
        left={
          <ArcillaIconButton
            icon="⌂"
            label={t.gameResult.mainMenu}
            onPress={onBackToMenu}
          />
        }
        center={
          <ArcillaWordmark
            gameId={gameId}
            title={viewModel.variantName.toUpperCase()}
            compact
          />
        }
        right={
          onOpenSettings ? (
            <ArcillaIconButton
              icon="⚙"
              label={t.navigation.settings}
              onPress={onOpenSettings}
            />
          ) : undefined
        }
      />
      <ScrollView contentContainerStyle={styles.container}>
        <Text
          accessibilityRole="header"
          style={[
            styles.title,
            isVictory ? styles.victoryTitle : styles.defeatTitle,
          ]}
        >
          {viewModel.title}
        </Text>

        {viewModel.newRecordLabel !== null && (
          <View style={styles.recordPill}>
            <Text style={styles.recordLabel}>{viewModel.newRecordLabel}</Text>
          </View>
        )}

        <View style={styles.showcaseCard}>
          <View style={styles.emblemBox}>
            <SkiaPolygonCanvas
              width={76}
              height={76}
              cells={[
                {
                  corners: emblemCorners(38, 35, 29),
                  color: isVictory
                    ? swatch.face
                    : ARCILLA_COLORS.previewInvalid,
                  kind: 'tile',
                  cutback: ARCILLA_GEOMETRY.cornerCutback,
                  highlightColor: isVictory
                    ? swatch.highlight
                    : ARCILLA_COLORS.surfaceCreamWarm,
                  sideColor: isVictory
                    ? swatch.side
                    : ARCILLA_COLORS.cardDarkClayDeep,
                  markColor: swatch.mark,
                  symbol: isVictory ? 'diamond' : 'cross',
                },
              ]}
            />
          </View>

          {viewModel.starsLabel !== null && (
            <View style={styles.starsSection}>
              <View style={styles.starsRow}>
                {[0, 1, 2].map((index) => (
                  <RevealStar
                    key={index}
                    index={index}
                    earned={index < earnedStars}
                  />
                ))}
              </View>
              <Text style={styles.starsCaption}>{viewModel.starsLabel}</Text>
            </View>
          )}
        </View>

        <View style={styles.summaryCard}>
          <Text style={styles.scoreLabel}>{viewModel.scoreLabel}</Text>
          {viewModel.seedLabel !== null && (
            <Text style={styles.seedLabel}>{viewModel.seedLabel}</Text>
          )}
        </View>

        {viewModel.warningLabel !== null && (
          <View style={styles.warningBanner}>
            <Text accessibilityRole="alert" style={styles.warningLabel}>
              {viewModel.warningLabel}
            </Text>
          </View>
        )}

        <View style={styles.actions}>
          {nextLevelId !== null && (
            <ArcillaButton
              label={t.gameResult.nextLevel}
              accentColor={theme.primaryPillStart}
              onPress={() => onNextLevel(nextLevelId)}
            />
          )}

          <ArcillaButton
            label={t.gameResult.retry}
            tone={nextLevelId === null ? 'primary' : 'cream'}
            accentColor={theme.primaryPillStart}
            onPress={onRetry}
          />

          <ArcillaButton
            label={t.gameResult.newGame}
            tone="cream"
            onPress={onNewGame}
          />

          <ArcillaButton
            label={t.gameResult.leaderboard}
            tone="cream"
            onPress={onOpenLeaderboard}
          />

          <ArcillaButton
            label={t.gameResult.mainMenu}
            tone="cream"
            onPress={onBackToMenu}
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: ARCILLA_COLORS.surfaceCream,
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingTop: 8,
    paddingBottom: 32,
    gap: 14,
  },
  title: {
    fontSize: 32,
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
    backgroundColor: ARCILLA_COLORS.cardDarkClay,
    borderColor: ARCILLA_COLORS.cardDarkClayBorder,
    borderWidth: 2,
    borderBottomWidth: 6,
    borderRadius: 26,
    paddingVertical: 18,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 10,
  },
  emblemBox: {
    width: 76,
    height: 76,
    alignItems: 'center',
    justifyContent: 'center',
  },
  starsSection: {
    alignItems: 'center',
    gap: 6,
  },
  starsRow: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'center',
  },
  starWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  starGlyph: {
    fontSize: 36,
  },
  starEarned: {
    color: ARCILLA_COLORS.goldStar,
    textShadowColor: ARCILLA_COLORS.goldStarBorder,
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 2,
  },
  starMuted: {
    color: ARCILLA_COLORS.mutedStar,
  },
  starsCaption: {
    fontSize: 14,
    fontWeight: '700',
    color: ARCILLA_COLORS.contentInverse,
  },
  summaryCard: {
    padding: 18,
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
    gap: 10,
  },
});
