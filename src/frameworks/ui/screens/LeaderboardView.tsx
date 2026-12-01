import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import type {
  LeaderboardTableOption,
  LeaderboardVariantOption,
  LeaderboardViewModel,
} from '@adapters/presentation/leaderboard/leaderboard-view-model';
import type { GameId } from '@domain/progress/player-progress';
import { useMessages } from '../i18n/LanguageContext';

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
}

/**
 * Passive view (Humble View): renders variant and table selectors, the top
 * rows with the player's own row highlighted, or the account/offline notices
 * prepared by `LeaderboardPresenter` (CU-14).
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
}: LeaderboardViewProps) {
  const t = useMessages();
  return (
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
          <ActivityIndicator accessibilityLabel={t.leaderboard.loading} />
        </View>
      ) : viewModel.kind === 'account-required' ? (
        <View style={styles.card}>
          <Text style={styles.message}>{viewModel.message}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={onOpenAccount}
            style={({ pressed }) => [
              styles.primaryButton,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={styles.primaryLabel}>{viewModel.actionLabel}</Text>
          </Pressable>
        </View>
      ) : viewModel.kind === 'notice' ? (
        <View style={styles.card}>
          <Text style={styles.message}>{viewModel.message}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={onRetry}
            style={({ pressed }) => [
              styles.secondaryButton,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={styles.secondaryLabel}>{t.common.tryAgain}</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.tableSection}>
          <View style={styles.meBanner}>
            <Text style={styles.meLabel}>{viewModel.meLabel}</Text>
          </View>

          {viewModel.emptyLabel !== null ? (
            <View style={styles.card}>
              <Text style={styles.message}>{viewModel.emptyLabel}</Text>
            </View>
          ) : (
            <View style={styles.list}>
              {viewModel.rows.map((row) => (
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
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 20,
    backgroundColor: '#f8fafc',
    gap: 16,
  },
  chips: {
    gap: 8,
    paddingVertical: 2,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#e2e8f0',
  },
  subChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#e2e8f0',
  },
  chipActive: {
    backgroundColor: '#0f172a',
  },
  chipLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
  },
  chipLabelActive: {
    color: '#ffffff',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
  },
  card: {
    padding: 20,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 16,
    alignItems: 'center',
  },
  message: {
    fontSize: 15,
    color: '#334155',
    textAlign: 'center',
  },
  primaryButton: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#0f172a',
  },
  secondaryButton: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#e2e8f0',
  },
  buttonPressed: {
    opacity: 0.75,
  },
  primaryLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#ffffff',
  },
  secondaryLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0f172a',
  },
  tableSection: {
    gap: 12,
  },
  meBanner: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#e0f2fe',
  },
  meLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0369a1',
  },
  list: {
    borderRadius: 12,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    gap: 12,
  },
  rowMe: {
    backgroundColor: '#eff6ff',
  },
  rank: {
    width: 44,
    fontSize: 15,
    fontWeight: '700',
    color: '#475569',
  },
  username: {
    flex: 1,
    fontSize: 15,
    color: '#0f172a',
  },
  score: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
  },
  textMe: {
    color: '#1d4ed8',
  },
});
