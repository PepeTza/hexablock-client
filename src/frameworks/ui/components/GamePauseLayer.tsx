import type { GameSessionControls } from '@adapters/presentation/game-session/game-session-controls';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useMessages } from '../i18n/LanguageContext';
import { PORTRAIT_LAYOUT } from '../layout/portrait-layout';
import type { GameScreenProps } from '../navigation/game-screen-registry';
import { useServices } from '../services/ServicesContext';

interface GamePauseLayerProps extends GameScreenProps {
  readonly controls: GameSessionControls;
}

/**
 * Humble View of the pause menu, the same for every game screen (CU-06): a
 * pause button while the game is in progress, and the menu (resume,
 * restart, settings, quit) while it is paused. While mounted, going to the
 * background pauses the game (`watchBackground`, RN-07); coming back shows
 * the menu, never resumes on its own (A3). Every decision is in
 * `GameSessionControls` and the session states (D-22).
 */
export function GamePauseLayer({
  controls,
  navigation,
  route,
}: GamePauseLayerProps) {
  const t = useMessages();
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

  // The game is over: the screen shows its end, there is nothing to pause.
  if (finished) return null;
  if (!paused) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.pause.pause}
        onPress={() => controls.pause()}
        style={styles.pauseButton}
      >
        <Text style={styles.pauseText}>{t.pause.pause}</Text>
      </Pressable>
    );
  }

  function quit() {
    setQuitting(true);
    // CU-06 A5: back to the menu with no result screen, saved or not (the
    // aspects log a failure; the game never blocks on it).
    void (controls.quit() ?? Promise.resolve())
      .catch(() => undefined)
      .then(() => navigation.navigate('Home'));
  }

  const actions = [
    { label: t.pause.resume, onPress: () => controls.resume() },
    {
      label: t.pause.restart,
      onPress: () => navigation.replace('Variant', route.params),
    },
    {
      label: t.pause.settings,
      onPress: () => navigation.navigate('Settings'),
    },
    { label: t.pause.quit, onPress: quit },
  ];
  return (
    <View style={styles.overlay} accessibilityViewIsModal>
      <View style={styles.menu}>
        <Text accessibilityRole="header" style={styles.title}>
          {t.pause.paused}
        </Text>
        {actions.map(({ label, onPress }) => (
          <Pressable
            key={label}
            accessibilityRole="button"
            accessibilityState={{ disabled: quitting }}
            disabled={quitting}
            onPress={onPress}
            style={styles.action}
          >
            <Text style={styles.actionText}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pauseButton: {
    position: 'absolute',
    ...PORTRAIT_LAYOUT.pauseButton,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#dfe6f1',
  },
  pauseText: { fontSize: 15, color: '#17243c', fontWeight: '600' },
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
  },
  menu: {
    minWidth: 240,
    padding: 20,
    gap: 10,
    borderRadius: 12,
    backgroundColor: '#ffffff',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#17243c',
    textAlign: 'center',
  },
  action: {
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    backgroundColor: '#2859aa',
  },
  actionText: { fontSize: 16, color: '#ffffff', fontWeight: '600' },
});
