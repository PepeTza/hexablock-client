import { StyleSheet, Text, View } from 'react-native';

import { ArcillaBackdrop } from '../components/ArcillaBackdrop';
import {
  ArcillaHeader,
  ArcillaIconButton,
  ArcillaWordmark,
} from '../components/ArcillaChrome';
import { useLanguage, useMessages } from '../i18n/LanguageContext';
import type { GameScreenProps } from '../navigation/game-screen-registry';
import { useServices } from '../services/ServicesContext';
import { arcillaCopy } from '../theme/arcilla-copy';
import { ARCILLA_COLORS } from '../theme/arcilla-theme';

/**
 * Destination of the `Variant` route: renders the game screen registered for
 * the route's `gameId` (`GameScreenRegistry`), or a "coming soon" message
 * when the variant has none. It never branches on `gameId`, so a fifth
 * variant needs no change here (RNF-01, #241).
 */
export function VariantScreen({ navigation, route }: GameScreenProps) {
  const t = useMessages();
  const copy = arcillaCopy(useLanguage());
  const { gameScreens } = useServices();
  const GameScreen = gameScreens.screenFor(route.params.gameId);
  if (GameScreen !== undefined) {
    return <GameScreen navigation={navigation} route={route} />;
  }
  return (
    <View style={styles.container}>
      <ArcillaBackdrop gameId={route.params.gameId} />
      <ArcillaHeader
        left={
          navigation.canGoBack() ? (
            <ArcillaIconButton
              icon="‹"
              label={copy.back}
              onPress={() => navigation.goBack()}
            />
          ) : undefined
        }
        center={
          <ArcillaWordmark
            gameId={route.params.gameId}
            title={route.params.name}
            compact
          />
        }
        right={
          <ArcillaIconButton
            icon="⚙"
            label={t.navigation.settings}
            onPress={() => navigation.navigate('Settings')}
          />
        }
      />
      <View style={styles.body}>
        <View style={styles.card}>
          <Text style={styles.message}>
            {t.common.comingSoon(route.params.name)}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ARCILLA_COLORS.surfaceCream,
  },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: ARCILLA_COLORS.surfaceCream,
    borderColor: ARCILLA_COLORS.surfaceCreamBorder,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderRadius: 22,
    paddingHorizontal: 24,
    paddingVertical: 20,
    maxWidth: 340,
  },
  message: {
    fontSize: 16,
    fontWeight: '700',
    color: ARCILLA_COLORS.contentPrimary,
    textAlign: 'center',
  },
});
