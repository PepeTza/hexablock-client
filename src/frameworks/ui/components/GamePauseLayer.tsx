import type { GameSessionControls } from '@adapters/presentation/game-session/game-session-controls';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMessages } from '../i18n/LanguageContext';
import type { GameScreenProps } from '../navigation/game-screen-registry';
import { useServices } from '../services/ServicesContext';
import { ARCILLA_COLORS, ARCILLA_GEOMETRY } from '../theme/arcilla-theme';

interface GamePauseLayerProps extends GameScreenProps {
  readonly controls: GameSessionControls;
}

/**
 * Humble View of the pause menu, the same for every game screen (CU-06): a
 * compact Arcilla pause button while the game is in progress (or controlled via
 * the screen's header), and the warm clay modal menu while paused.
 */
export function GamePauseLayer({
  controls,
  navigation,
  route,
}: GamePauseLayerProps) {
  const t = useMessages();
  const insets = useSafeAreaInsets();
  const { watchBackground } = useServices();
  const [paused, setPaused] = useState(controls.isPaused);
  const [finished, setFinished] = useState(controls.isFinished);
  const [quitting, setQuitting] = useState(false);

  useEffect(
    () =>
      controls.onPauseChange(() => {
        setPaused(controls.isPaused);
        setFinished(controls.isFinished);
      }),
    [controls],
  );
  useEffect(() => watchBackground(controls), [controls, watchBackground]);

  if (finished) return null;
  if (!paused) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.pause.pause}
        onPress={() => controls.pause()}
        style={({ pressed }) => [
          styles.pauseButton,
          { top: Math.max(insets.top + 6, 14) },
          pressed && styles.buttonPressed,
        ]}
      >
        <Text accessible={false} style={styles.pauseGlyph}>
          ⏸
        </Text>
      </Pressable>
    );
  }

  function quit() {
    setQuitting(true);
    void (controls.quit() ?? Promise.resolve())
      .catch(() => undefined)
      .then(() => navigation.navigate('Home'));
  }

  const actions = [
    { label: t.pause.resume, onPress: () => controls.resume(), primary: true },
    {
      label: t.pause.restart,
      onPress: () => navigation.replace('Variant', route.params),
      primary: false,
    },
    {
      label: t.pause.settings,
      onPress: () => navigation.navigate('Settings'),
      primary: false,
    },
    { label: t.pause.quit, onPress: quit, primary: false },
  ];

  return (
    <View style={styles.overlay} accessibilityViewIsModal>
      <View style={styles.menu}>
        <Text accessibilityRole="header" style={styles.title}>
          {t.pause.paused}
        </Text>
        {actions.map(({ label, onPress, primary }) => (
          <Pressable
            key={label}
            accessibilityRole="button"
            accessibilityState={{ disabled: quitting }}
            disabled={quitting}
            onPress={onPress}
            style={({ pressed }) => [
              styles.action,
              primary && styles.primaryAction,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text
              style={[styles.actionText, primary && styles.primaryActionText]}
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pauseButton: {
    position: 'absolute',
    right: 66,
    width: ARCILLA_GEOMETRY.minimumTouchTarget,
    height: ARCILLA_GEOMETRY.minimumTouchTarget,
    borderRadius: 15,
    backgroundColor: ARCILLA_COLORS.controlFaceTop,
    borderWidth: 1.5,
    borderBottomWidth: 3.5,
    borderColor: ARCILLA_COLORS.controlEdge,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  pauseGlyph: {
    fontSize: 16,
    fontWeight: '800',
    color: ARCILLA_COLORS.contentPrimary,
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(43, 22, 16, 0.58)',
    zIndex: 20,
  },
  menu: {
    minWidth: 260,
    padding: 20,
    borderRadius: 24,
    backgroundColor: ARCILLA_COLORS.surfaceCream,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: ARCILLA_COLORS.controlEdge,
    gap: 10,
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    color: ARCILLA_COLORS.contentPrimary,
    textAlign: 'center',
    marginBottom: 4,
  },
  action: {
    minHeight: ARCILLA_GEOMETRY.minimumTouchTarget,
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: ARCILLA_COLORS.surfaceCreamWarm,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    borderColor: ARCILLA_COLORS.surfaceCreamBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryAction: {
    backgroundColor: ARCILLA_COLORS.primaryPillStart,
    borderColor: ARCILLA_COLORS.cardDarkClayBorder,
  },
  actionText: {
    fontSize: 16,
    fontWeight: '800',
    color: ARCILLA_COLORS.contentPrimary,
  },
  primaryActionText: {
    color: ARCILLA_COLORS.contentInverse,
  },
  buttonPressed: {
    transform: [{ translateY: 1 }],
    opacity: 0.9,
  },
});
