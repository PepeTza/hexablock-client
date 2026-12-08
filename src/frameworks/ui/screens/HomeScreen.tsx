import type { MainMenuViewModel } from '@adapters/presentation/main-menu/main-menu-view-model';
import { MENU_VARIANTS } from '@adapters/presentation/main-menu/menu-variants';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';

import { ArcillaBackdrop } from '../components/ArcillaBackdrop';
import { useLanguage, useMessages } from '../i18n/LanguageContext';
import type { RootStackParamList } from '../navigation/routes';
import { useServices } from '../services/ServicesContext';
import { ARCILLA_CHROME_ARTWORK } from '../theme/arcilla-artwork';
import { ARCILLA_COLORS } from '../theme/arcilla-theme';
import { MainMenuView } from './MainMenuView';

type HomeScreenProps = NativeStackScreenProps<RootStackParamList, 'Home'>;

/**
 * Main menu container screen: loads the view model from `MainMenuPresenter`
 * and forwards user actions to React Navigation.
 *
 * The menu stays mounted under the other screens of the stack, so it reloads
 * every time it becomes visible again (`useFocusEffect`), not only when it is
 * first created: coming back from a game shows the new record. The spinner
 * appears only on the first load; on later visits the previous menu stays on
 * screen while it reloads.
 */
export function HomeScreen({ navigation }: HomeScreenProps) {
  const { mainMenu, menuDemos } = useServices();
  const language = useLanguage();
  const t = useMessages();
  const [viewModel, setViewModel] = useState<MainMenuViewModel | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void mainMenu.load().then((loaded) => {
        if (active) {
          setViewModel(loaded);
        }
      });
      return () => {
        active = false;
      };
      // The language is a dependency: a change rebuilds the labels (HU06).
    }, [mainMenu, language]),
  );

  if (viewModel === null) {
    return (
      <View style={styles.loading}>
        <ArcillaBackdrop gameId="hexa-lines" surface="menu" />
        <View style={styles.loadingCard}>
          <Image
            source={ARCILLA_CHROME_ARTWORK.hexahubWordmark.source}
            resizeMode="contain"
            style={styles.loadingBrand}
          />
          <ActivityIndicator
            accessibilityLabel={t.mainMenu.loading}
            color={ARCILLA_COLORS.primaryPillStart}
          />
          <Text style={styles.loadingLabel}>{t.mainMenu.loading}</Text>
        </View>
      </View>
    );
  }

  return (
    <MainMenuView
      viewModel={viewModel}
      onSelectVariant={(gameId, name) => {
        const entry = MENU_VARIANTS.find(
          (variant) => variant.gameId === gameId,
        );
        if (entry?.progressKind === 'levels') {
          navigation.navigate('LevelSelection', {
            gameId,
            name,
            showStars: entry.showStars ?? false,
          });
          return;
        }
        navigation.navigate('Variant', { gameId, name });
      }}
      onOpenSettings={() => navigation.navigate('Settings')}
      onOpenAccount={() => navigation.navigate('Account')}
      onOpenLeaderboard={() => navigation.navigate('Leaderboard')}
      demoFor={(gameId) => menuDemos.demoFor(gameId)}
    />
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: ARCILLA_COLORS.surfaceCream,
  },
  loadingCard: {
    backgroundColor: ARCILLA_COLORS.surfaceCream,
    borderColor: ARCILLA_COLORS.surfaceCreamBorder,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderRadius: 26,
    paddingHorizontal: 28,
    paddingVertical: 24,
    alignItems: 'center',
    gap: 14,
  },
  loadingBrand: {
    width: 196,
    height: Math.round(
      196 / ARCILLA_CHROME_ARTWORK.hexahubWordmark.aspectRatio,
    ),
  },
  loadingLabel: {
    color: ARCILLA_COLORS.contentSecondary,
    fontSize: 15,
    fontWeight: '600',
  },
});
