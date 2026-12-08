import type {
  LeaderboardRow,
  LeaderboardTableOption,
  LeaderboardVariantOption,
  LeaderboardViewModel,
} from '@adapters/presentation/leaderboard/leaderboard-view-model';
import type { GameId } from '@domain/progress/player-progress';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { ArcillaBackdrop } from '../components/ArcillaBackdrop';
import {
  ArcillaButton,
  ArcillaHeader,
  ArcillaIconButton,
  ArcillaWordmark,
} from '../components/ArcillaChrome';
import { useLanguage, useMessages } from '../i18n/LanguageContext';
import { arcillaCopy } from '../theme/arcilla-copy';
import { ARCILLA_COLORS, ARCILLA_GEOMETRY } from '../theme/arcilla-theme';

/** Props for the passive `LeaderboardView`. */
export interface LeaderboardViewProps {
  readonly variants: readonly LeaderboardVariantOption[];
  readonly selectedGameId: GameId;
  readonly tableOptions: readonly LeaderboardTableOption[];
  readonly selectedLevelId: string | null;
  readonly loading: boolean;
  readonly viewModel: LeaderboardViewModel | null;
  readonly onSelectVariant: (gameId: GameId) => void;
  readonly onSelectTable: (levelId: string | null) => void;
  readonly onOpenAccount: () => void;
  readonly onRetry: () => void;
  readonly onBack?: () => void;
  readonly onOpenSettings?: () => void;
}

interface PodiumSlot {
  readonly row: LeaderboardRow;
  readonly place: 1 | 2 | 3;
}

function buildPodiumSlots(
  rows: readonly LeaderboardRow[],
): readonly PodiumSlot[] {
  const first = rows[0];
  const second = rows[1];
  const third = rows[2];
  const ordered: PodiumSlot[] = [];
  if (second !== undefined) ordered.push({ row: second, place: 2 });
  if (first !== undefined) ordered.push({ row: first, place: 1 });
  if (third !== undefined) ordered.push({ row: third, place: 3 });
  return ordered;
}

/**
 * Passive view (Humble View): renders variant and table selectors, the brown
 * clay podium for top 3 + cream rank list for 4+, the player's own banner,
 * or account/offline notices prepared by `LeaderboardPresenter` (CU-14).
 */
export function LeaderboardView({
  variants,
  selectedGameId,
  tableOptions,
  selectedLevelId,
  loading,
  viewModel,
  onSelectVariant,
  onSelectTable,
  onOpenAccount,
  onRetry,
  onBack,
  onOpenSettings,
}: LeaderboardViewProps) {
  const t = useMessages();
  const copy = arcillaCopy(useLanguage());
  const backdropId = selectedGameId || 'hexa-lines';

  return (
    <View style={styles.root}>
      <ArcillaBackdrop gameId={backdropId} />
      <ArcillaHeader
        left={
          onBack ? (
            <ArcillaIconButton icon="‹" label={copy.back} onPress={onBack} />
          ) : undefined
        }
        center={
          <ArcillaWordmark
            gameId={backdropId}
            title={t.navigation.leaderboard.toUpperCase()}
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
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          {variants.map((variant) => {
            const active = variant.gameId === selectedGameId;
            return (
              <Pressable
                key={variant.gameId}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => onSelectVariant(variant.gameId)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text
                  style={[styles.chipLabel, active && styles.chipLabelActive]}
                >
                  {variant.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {tableOptions.length > 1 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}
          >
            {tableOptions.map((option) => {
              const active = option.levelId === selectedLevelId;
              return (
                <Pressable
                  key={option.levelId ?? 'global'}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => onSelectTable(option.levelId)}
                  style={[styles.subChip, active && styles.chipActive]}
                >
                  <Text
                    style={[styles.chipLabel, active && styles.chipLabelActive]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {loading || viewModel === null ? (
          <View style={styles.centered}>
            <View style={styles.card}>
              <ActivityIndicator
                accessibilityLabel={t.leaderboard.loading}
                color={ARCILLA_COLORS.primaryPillStart}
              />
            </View>
          </View>
        ) : viewModel.kind === 'account-required' ? (
          <View style={styles.card}>
            <Text style={styles.message}>{viewModel.message}</Text>
            <ArcillaButton
              label={viewModel.actionLabel}
              onPress={onOpenAccount}
            />
          </View>
        ) : viewModel.kind === 'notice' ? (
          <View style={styles.card}>
            <Text style={styles.message}>{viewModel.message}</Text>
            <ArcillaButton
              label={t.common.tryAgain}
              tone="cream"
              onPress={onRetry}
            />
          </View>
        ) : (
          <View style={styles.tableSection}>
            <View style={styles.meBanner}>
              <Text style={styles.meCaption}>{copy.yourRank}</Text>
              <Text style={styles.meLabel}>{viewModel.meLabel}</Text>
            </View>

            {viewModel.emptyLabel !== null ? (
              <View style={styles.card}>
                <Text style={styles.message}>{viewModel.emptyLabel}</Text>
              </View>
            ) : (
              <>
                <View style={styles.podiumCard}>
                  <Text style={styles.podiumTitle}>{copy.podium}</Text>
                  <View style={styles.podiumRow}>
                    {buildPodiumSlots(viewModel.rows).map(({ row, place }) => (
                      <View
                        key={row.key}
                        style={[
                          styles.podiumSlot,
                          place === 1 && styles.podiumFirst,
                          place === 2 && styles.podiumSecond,
                          place === 3 && styles.podiumThird,
                          row.isMe && styles.podiumMe,
                        ]}
                      >
                        <View
                          style={[
                            styles.medalBadge,
                            place === 1 && styles.medalGold,
                            place === 2 && styles.medalSilver,
                            place === 3 && styles.medalBronze,
                          ]}
                        >
                          <Text style={styles.medalText}>{row.rankLabel}</Text>
                        </View>
                        <Text numberOfLines={1} style={styles.podiumName}>
                          {row.username}
                        </Text>
                        <Text
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.75}
                          style={styles.podiumScore}
                        >
                          {row.scoreLabel}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>

                {viewModel.rows.length > 3 && (
                  <View style={styles.list}>
                    {viewModel.rows.slice(3).map((row) => (
                      <View
                        key={row.key}
                        style={[styles.row, row.isMe && styles.rowMe]}
                      >
                        <Text style={[styles.rank, row.isMe && styles.textMe]}>
                          {row.rankLabel}
                        </Text>
                        <Text
                          numberOfLines={1}
                          style={[styles.username, row.isMe && styles.textMe]}
                        >
                          {row.username}
                        </Text>
                        <Text style={[styles.score, row.isMe && styles.textMe]}>
                          {row.scoreLabel}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
              </>
            )}
          </View>
        )}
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
    paddingHorizontal: 18,
    paddingTop: 6,
    paddingBottom: 28,
    gap: 12,
  },
  chips: {
    gap: 8,
    paddingVertical: 2,
  },
  chip: {
    minHeight: ARCILLA_GEOMETRY.minimumTouchTarget,
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderRadius: 999,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    borderColor: ARCILLA_COLORS.surfaceCreamBorder,
    backgroundColor: ARCILLA_COLORS.surfaceCream,
  },
  subChip: {
    minHeight: ARCILLA_GEOMETRY.minimumTouchTarget,
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: ARCILLA_COLORS.surfaceCreamBorder,
    backgroundColor: ARCILLA_COLORS.surfaceCreamWarm,
  },
  chipActive: {
    backgroundColor: ARCILLA_COLORS.cardDarkClay,
    borderColor: ARCILLA_COLORS.cardDarkClayBorder,
  },
  chipLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: ARCILLA_COLORS.contentPrimary,
  },
  chipLabelActive: {
    color: ARCILLA_COLORS.contentInverse,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
  },
  card: {
    width: '100%',
    padding: 22,
    borderRadius: 24,
    backgroundColor: ARCILLA_COLORS.surfaceCream,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: ARCILLA_COLORS.surfaceCreamBorder,
    gap: 16,
    alignItems: 'center',
  },
  message: {
    fontSize: 15,
    fontWeight: '600',
    color: ARCILLA_COLORS.contentPrimary,
    textAlign: 'center',
    lineHeight: 22,
  },
  tableSection: {
    gap: 12,
  },
  meBanner: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 18,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    borderColor: ARCILLA_COLORS.surfaceCreamBorder,
    backgroundColor: ARCILLA_COLORS.surfaceCream,
    gap: 2,
  },
  meCaption: {
    fontSize: 11,
    fontWeight: '800',
    color: ARCILLA_COLORS.contentSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  meLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: ARCILLA_COLORS.contentPrimary,
  },
  podiumCard: {
    backgroundColor: ARCILLA_COLORS.cardDarkClay,
    borderColor: ARCILLA_COLORS.cardDarkClayBorder,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderRadius: 26,
    padding: 16,
    gap: 12,
  },
  podiumTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: ARCILLA_COLORS.goldStar,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    textAlign: 'center',
  },
  podiumRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 8,
  },
  podiumSlot: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    borderColor: ARCILLA_COLORS.trayRimTop,
    backgroundColor: ARCILLA_COLORS.trayInset,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 5,
  },
  podiumFirst: {
    minHeight: 118,
    backgroundColor: ARCILLA_COLORS.badgeDark,
    borderColor: ARCILLA_COLORS.goldStar,
  },
  podiumSecond: {
    minHeight: 100,
  },
  podiumThird: {
    minHeight: 92,
  },
  podiumMe: {
    borderColor: ARCILLA_COLORS.goldStar,
    borderWidth: 2,
  },
  medalBadge: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: ARCILLA_COLORS.cardDarkClayBorder,
  },
  medalGold: {
    backgroundColor: ARCILLA_COLORS.goldStar,
  },
  medalSilver: {
    backgroundColor: ARCILLA_COLORS.surfaceCreamWarm,
  },
  medalBronze: {
    backgroundColor: ARCILLA_COLORS.controlFaceBottom,
  },
  medalText: {
    fontSize: 12,
    fontWeight: '900',
    color: ARCILLA_COLORS.badgeDark,
  },
  podiumName: {
    fontSize: 13,
    fontWeight: '700',
    color: ARCILLA_COLORS.contentInverse,
    textAlign: 'center',
  },
  podiumScore: {
    fontSize: 15,
    fontWeight: '900',
    color: ARCILLA_COLORS.goldStar,
    fontVariant: ['tabular-nums'],
  },
  list: {
    borderRadius: 22,
    backgroundColor: ARCILLA_COLORS.surfaceCream,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: ARCILLA_COLORS.surfaceCreamBorder,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: ARCILLA_COLORS.surfaceCreamWarm,
    gap: 12,
  },
  rowMe: {
    backgroundColor: ARCILLA_COLORS.surfaceCreamWarm,
  },
  rank: {
    width: 44,
    fontSize: 14,
    fontWeight: '800',
    color: ARCILLA_COLORS.contentSecondary,
    fontVariant: ['tabular-nums'],
  },
  username: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: ARCILLA_COLORS.contentPrimary,
  },
  score: {
    fontSize: 15,
    fontWeight: '800',
    color: ARCILLA_COLORS.contentPrimary,
    fontVariant: ['tabular-nums'],
  },
  textMe: {
    color: ARCILLA_COLORS.primaryPillStart,
    fontWeight: '800',
  },
});
