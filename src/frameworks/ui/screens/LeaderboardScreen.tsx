import { useCallback, useEffect, useState } from 'react';

import type {
  LeaderboardTableOption,
  LeaderboardViewModel,
} from '@adapters/presentation/leaderboard/leaderboard-view-model';
import type { GameId } from '@domain/progress/player-progress';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import type { RootStackParamList } from '../navigation/routes';
import { useServices } from '../services/ServicesContext';
import { LeaderboardView } from './LeaderboardView';
import { useLanguage } from '../i18n/LanguageContext';

type LeaderboardScreenProps = NativeStackScreenProps<
  RootStackParamList,
  'Leaderboard'
>;

/**
 * Container screen for the leaderboard (CU-14, HU32): reloads on focus (so
 * returning from the account screen shows the table right away) and forwards
 * variant, table and account actions to `LeaderboardPresenter` and navigation.
 */
export function LeaderboardScreen({
  navigation,
  route,
}: LeaderboardScreenProps) {
  return (
    <LeaderboardContent
      key={JSON.stringify([route.params?.gameId, route.params?.levelId])}
      navigation={navigation}
      route={route}
    />
  );
}

function LeaderboardContent({ navigation, route }: LeaderboardScreenProps) {
  const language = useLanguage();
  const { leaderboard } = useServices();
  const variants = leaderboard.variants();
  const initialGameId = route.params?.gameId ?? variants[0]?.gameId ?? '';
  const initialLevelId = route.params?.levelId ?? null;

  const [selectedGameId, setSelectedGameId] = useState<GameId>(initialGameId);
  const [selectedLevelId, setSelectedLevelId] = useState<string | null>(
    initialLevelId,
  );
  const [tableOptions, setTableOptions] = useState<
    readonly LeaderboardTableOption[]
  >([]);
  const [viewModel, setViewModel] = useState<LeaderboardViewModel | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;
    void leaderboard.tableOptions(selectedGameId).then((options) => {
      if (active) setTableOptions(options);
    });
    return () => {
      active = false;
    };
    // The language is a dependency: the table names are rebuilt in it.
  }, [leaderboard, selectedGameId, language]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      void leaderboard
        .load({ gameId: selectedGameId, levelId: selectedLevelId })
        .then((loaded) => {
          if (!active) return;
          setViewModel(loaded);
          setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [leaderboard, selectedGameId, selectedLevelId, reloadTick, language]),
  );

  return (
    <LeaderboardView
      variants={variants}
      selectedGameId={selectedGameId}
      tableOptions={tableOptions}
      selectedLevelId={selectedLevelId}
      loading={loading}
      viewModel={viewModel}
      onSelectVariant={(gameId) => {
        if (gameId === selectedGameId && selectedLevelId === null) return;
        if (gameId !== selectedGameId) setTableOptions([]);
        setViewModel(null);
        setLoading(true);
        setSelectedGameId(gameId);
        setSelectedLevelId(null);
      }}
      onSelectTable={(levelId) => {
        if (levelId === selectedLevelId) return;
        setViewModel(null);
        setLoading(true);
        setSelectedLevelId(levelId);
      }}
      onOpenAccount={() => navigation.navigate('Account')}
      onRetry={() => setReloadTick((count) => count + 1)}
      onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
      onOpenSettings={() => navigation.navigate('Settings')}
    />
  );
}
