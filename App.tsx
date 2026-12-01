import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { createAppServices } from './src/frameworks/composition-root';
import { LanguageProvider } from './src/frameworks/ui/i18n/LanguageContext';
import { RootNavigator } from './src/frameworks/ui/navigation/RootNavigator';
import { ServicesProvider } from './src/frameworks/ui/services/ServicesContext';

/** Application root. It wires dependencies and mounts navigation; it holds no game logic. */
export default function App() {
  const [services] = useState(createAppServices);
  const [languageReady, setLanguageReady] = useState(false);
  // Once, when the app opens: sends progress an earlier launch left queued
  // and picks the language before the first screen, so it never flashes in
  // another language (RN-41).
  useEffect(() => {
    services.onAppOpen();
    void services.loadLanguage().finally(() => setLanguageReady(true));
  }, [services]);

  return (
    <GestureHandlerRootView style={styles.root}>
      <ServicesProvider services={services}>
        {languageReady ? (
          <LanguageProvider>
            <RootNavigator />
          </LanguageProvider>
        ) : null}
        <StatusBar style="auto" />
      </ServicesProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
