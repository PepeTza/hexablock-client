import { StyleSheet, Text, View } from 'react-native';

import type { GameScreenProps } from '../navigation/game-screen-registry';
import { useServices } from '../services/ServicesContext';
import { useMessages } from '../i18n/LanguageContext';

/**
 * Destination of the `Variant` route: renders the game screen registered for
 * the route's `gameId` (`GameScreenRegistry`), or a "coming soon" message
 * when the variant has none. It never branches on `gameId`, so a fifth
 * variant needs no change here (RNF-01, #241).
 */
export function VariantScreen({ navigation, route }: GameScreenProps) {
  const t = useMessages();
  const { gameScreens } = useServices();
  const GameScreen = gameScreens.screenFor(route.params.gameId);
  if (GameScreen !== undefined) {
    return <GameScreen navigation={navigation} route={route} />;
  }
  return (
    <View style={styles.container}>
      <Text style={styles.message}>
        {t.common.comingSoon(route.params.name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#f8fafc',
  },
  message: {
    fontSize: 16,
    color: '#475569',
    textAlign: 'center',
  },
});
