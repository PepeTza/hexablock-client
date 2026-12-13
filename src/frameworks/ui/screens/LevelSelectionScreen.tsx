import type { LevelSelection } from '@application/use-cases/load-levels';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { ArcillaBackdrop } from '../components/ArcillaBackdrop';
import {
  ArcillaButton,
  ArcillaHeader,
  ArcillaIconButton,
  ArcillaWordmark,
} from '../components/ArcillaChrome';
import { useLanguage, useMessages } from '../i18n/LanguageContext';
import { sameLevelSelection } from '../layout/level-map-selection';
import type { RootStackParamList } from '../navigation/routes';
import { useServices } from '../services/ServicesContext';
import { arcillaCopy } from '../theme/arcilla-copy';
import { ARCILLA_COLORS } from '../theme/arcilla-theme';
import { LevelSelectionView } from './LevelSelectionView';

type LevelSelectionScreenProps = NativeStackScreenProps<
  RootStackParamList,
  'LevelSelection'
>;

type LoadState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'error'; readonly message: string }
  | { readonly kind: 'ready'; readonly selection: LevelSelection };

const EMPTY_SELECTION: LevelSelection = {
  levels: [],
  completedLevels: 0,
  totalStars: 0,
};

/**
 * Container screen for level selection (RF-15, CU-08): loads ordered levels
 * and progress on focus and forwards unlocked selections to the variant route.
 */
export function LevelSelectionScreen({
  navigation,
  route,
}: LevelSelectionScreenProps) {
  const t = useMessages();
  const copy = arcillaCopy(useLanguage());
  const focused = useIsFocused();
  const { loadLevels, onContentRefreshed, sessionOnlyProgress } = useServices();
  const { gameId, name, showStars } = route.params;
  const [state, setState] = useState<LoadState>({ kind: 'loading' });

  const fetchLevels = useCallback(() => {
    if (loadLevels === undefined) {
      setState({ kind: 'ready', selection: EMPTY_SELECTION });
      return () => undefined;
    }
    let active = true;
    void loadLevels.execute({ gameId }).then((outcome) => {
      if (!active) return;
      if (outcome.isLeft()) {
        setState({
          kind: 'error',
          message: t.levels.loadFailed,
        });
        return;
      }
      const selection = outcome.value;
      setState((previous) =>
        previous.kind === 'ready' &&
        sameLevelSelection(previous.selection, selection)
          ? previous
          : { kind: 'ready', selection },
      );
    });
    return () => {
      active = false;
    };
  }, [gameId, loadLevels, t]);

  useFocusEffect(fetchLevels);

  // New levels downloaded while the screen is open appear without leaving it
  // (CU-15 step 6).
  useEffect(() => {
    let cancelFetch: () => void = () => undefined;
    const unsubscribe = onContentRefreshed(() => {
      cancelFetch();
      cancelFetch = fetchLevels();
    });
    return () => {
      unsubscribe();
      cancelFetch();
    };
  }, [fetchLevels, onContentRefreshed]);

  // Focus changes alone should not rebuild an unchanged native map.
  const selectLevel = useCallback(
    (levelId: string) =>
      navigation.navigate('Variant', { gameId, name, levelId }),
    [gameId, name, navigation],
  );
  const goBack = useCallback(() => navigation.goBack(), [navigation]);
  const openSettings = useCallback(
    () => navigation.navigate('Settings'),
    [navigation],
  );

  const header = (
    <ArcillaHeader
      left={
        navigation.canGoBack() ? (
          <ArcillaIconButton icon="‹" label={copy.back} onPress={goBack} />
        ) : undefined
      }
      center={
        <ArcillaWordmark gameId={gameId} title={name.toUpperCase()} compact />
      }
      right={
        <ArcillaIconButton
          icon="settings"
          label={t.navigation.settings}
          onPress={openSettings}
        />
      }
    />
  );

  // Release hidden WebGL surfaces and recreate them when the map regains focus.
  if (process.env.EXPO_OS === 'web' && !focused) return null;

  if (state.kind === 'loading') {
    return (
      <View style={styles.root}>
        <ArcillaBackdrop gameId={gameId} />
        {header}
        <View style={styles.centered}>
          <View style={styles.card}>
            <ActivityIndicator
              accessibilityLabel={t.levels.loading}
              color={ARCILLA_COLORS.primaryPillStart}
            />
            <Text style={styles.loadingText}>{t.levels.loading}</Text>
          </View>
        </View>
      </View>
    );
  }

  if (state.kind === 'error') {
    return (
      <View style={styles.root}>
        <ArcillaBackdrop gameId={gameId} />
        {header}
        <View style={styles.centered}>
          <View style={styles.card}>
            <Text accessibilityRole="alert" style={styles.errorText}>
              {state.message}
            </Text>
            <ArcillaButton
              label={t.common.tryAgain}
              onPress={() => {
                setState({ kind: 'loading' });
                fetchLevels();
              }}
            />
          </View>
        </View>
      </View>
    );
  }

  return (
    <LevelSelectionView
      gameId={gameId}
      title={name}
      showStars={showStars}
      sessionOnly={sessionOnlyProgress?.() ?? false}
      selection={state.selection}
      onSelectLevel={selectLevel}
      onBack={navigation.canGoBack() ? goBack : undefined}
      onOpenSettings={openSettings}
    />
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: ARCILLA_COLORS.surfaceCream,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    padding: 22,
    borderRadius: 24,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: ARCILLA_COLORS.surfaceCreamBorder,
    backgroundColor: ARCILLA_COLORS.surfaceCream,
    gap: 14,
    alignItems: 'center',
  },
  loadingText: {
    color: ARCILLA_COLORS.contentSecondary,
    fontSize: 15,
    fontWeight: '600',
  },
  errorText: {
    color: ARCILLA_COLORS.previewInvalid,
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 22,
  },
});
