import type { GameResultInput } from '@adapters/presentation/game-result/game-result-view-model';
import { useCallback, useEffect, useState } from 'react';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { StyleSheet, Text, View } from 'react-native';

import { ArcillaBackdrop } from '../components/ArcillaBackdrop';
import {
  ArcillaHeader,
  ArcillaIconButton,
  ArcillaWordmark,
} from '../components/ArcillaChrome';
import { useLanguage, useMessages } from '../i18n/LanguageContext';
import { GameResultOverlayContext } from '../navigation/game-result-overlay-context';
import type { GameScreenProps } from '../navigation/game-screen-registry';
import { useServices } from '../services/ServicesContext';
import { arcillaCopy } from '../theme/arcilla-copy';
import { ARCILLA_COLORS } from '../theme/arcilla-theme';
import { GameResultContent } from './GameResultScreen';
import { usePrefersReducedMotion } from '../components/ReducedMotionContext';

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
  const [attempt, setAttempt] = useState({
    levelId: route.params.levelId,
    key: 0,
  });
  const [result, setResult] = useState<{
    readonly input: GameResultInput;
    readonly onRetrySave?: () => void;
  } | null>(null);
  const presentResult = useCallback(
    (input: GameResultInput, onRetrySave?: () => void) => {
      setResult({ input, onRetrySave });
    },
    [],
  );
  function startGame(levelId: string | null) {
    setAttempt((current) => ({ levelId, key: current.key + 1 }));
    setResult(null);
  }

  if (GameScreen !== undefined) {
    return (
      <GameResultOverlayContext.Provider value={presentResult}>
        <View style={styles.container}>
          <View
            style={styles.board}
            pointerEvents={result === null ? 'auto' : 'none'}
            importantForAccessibility={
              result === null ? 'auto' : 'no-hide-descendants'
            }
            accessibilityElementsHidden={result !== null}
          >
            <GameScreen
              key={attempt.key}
              navigation={navigation}
              route={{
                ...route,
                params: { ...route.params, levelId: attempt.levelId },
              }}
            />
          </View>
          {result !== null && (
            <ResultOverlay
              navigation={navigation}
              result={result.input}
              onRetrySave={result.onRetrySave}
              onStartGame={startGame}
            />
          )}
        </View>
      </GameResultOverlayContext.Provider>
    );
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

function ResultOverlay({
  navigation,
  result,
  onRetrySave,
  onStartGame,
}: {
  readonly navigation: GameScreenProps['navigation'];
  readonly result: GameResultInput;
  readonly onRetrySave?: () => void;
  readonly onStartGame: (levelId: string | null) => void;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const opacity = useSharedValue(reducedMotion ? 1 : 0);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));

  useEffect(() => {
    if (reducedMotion) return;
    // Keep the completed board visible while the result canvas mounts.
    let secondFrame: number | undefined;
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => {
        opacity.value = withTiming(1, {
          duration: 350,
          easing: Easing.inOut(Easing.cubic),
        });
      });
    });
    return () => {
      cancelAnimationFrame(firstFrame);
      if (secondFrame !== undefined) cancelAnimationFrame(secondFrame);
    };
  }, [opacity, reducedMotion]);

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, style]}
      accessibilityViewIsModal
    >
      <GameResultContent
        navigation={navigation}
        resultInput={result}
        onRetrySave={onRetrySave}
        onStartGame={onStartGame}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  board: { flex: 1 },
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
