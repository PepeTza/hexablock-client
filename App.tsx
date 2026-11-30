import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { createAppServices } from './src/frameworks/composition-root';
import { RootNavigator } from './src/frameworks/ui/navigation/RootNavigator';
import { ServicesProvider } from './src/frameworks/ui/services/ServicesContext';

/** Application root. It wires dependencies and mounts navigation; it holds no game logic. */
export default function App() {
  const [services] = useState(createAppServices);
  // Once, when the app opens: sends progress an earlier launch left queued.
  useEffect(() => {
    services.onAppOpen();
  }, [services]);

  return (
    <GestureHandlerRootView style={styles.root}>
      <ServicesProvider services={services}>
        <RootNavigator />
        <StatusBar style="auto" />
      </ServicesProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
