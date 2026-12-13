import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { createAppServices } from './src/frameworks/composition-root';
import { ArcillaLoading } from './src/frameworks/ui/components/ArcillaLoading';
import {
  ReducedMotionProvider,
  usePrefersReducedMotion,
} from './src/frameworks/ui/components/ReducedMotionContext';
import { LanguageProvider } from './src/frameworks/ui/i18n/LanguageContext';
import { RootNavigator } from './src/frameworks/ui/navigation/RootNavigator';
import { ServicesProvider } from './src/frameworks/ui/services/ServicesContext';

const INTRO_DURATION_MS = 720;

/**
 * Application root. The reduce motion preference is read once for the whole
 * app (#341), above the intro, which skips its animation when it is on.
 */
export default function App() {
  return (
    <ReducedMotionProvider>
      <AppContent />
    </ReducedMotionProvider>
  );
}

/** Wires dependencies and mounts navigation; it holds no game logic. */
function AppContent() {
  const [services] = useState(createAppServices);
  const [settingsReady, setSettingsReady] = useState(false);
  const [introFinished, setIntroFinished] = useState(false);
  const reducedMotion = usePrefersReducedMotion();
  const showIntro = !settingsReady || (!introFinished && !reducedMotion);

  useEffect(() => {
    const timeout = setTimeout(() => setIntroFinished(true), INTRO_DURATION_MS);
    return () => clearTimeout(timeout);
  }, []);

  // Once, when the app opens: sends progress an earlier launch left queued
  // and loads language and audio settings before the first screen, so it never
  // flashes in another language or plays muted audio (RN-41, HU05, HU06).
  useEffect(() => {
    services.onAppOpen();
    void Promise.allSettled([
      services.loadLanguage(),
      services.loadAudioSettings(),
      services.loadPlacementHaptics(),
    ]).finally(() => setSettingsReady(true));
  }, [services]);

  return (
    <SafeAreaProvider>
      <GestureHandlerRootView style={styles.root}>
        <ServicesProvider services={services}>
          <LanguageProvider>
            {showIntro ? <ArcillaLoading /> : <RootNavigator />}
          </LanguageProvider>
          <StatusBar style={showIntro ? 'light' : 'dark'} />
        </ServicesProvider>
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
