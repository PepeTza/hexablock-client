import type { ComponentType } from 'react';

import type { GameResultInput } from '@adapters/presentation/game-result/game-result-view-model';
import { NavigationContainer } from '@react-navigation/native';
import {
  createNativeStackNavigator,
  type NativeStackScreenProps,
} from '@react-navigation/native-stack';

import { AccountScreen } from '../screens/AccountScreen';
import { GameResultScreen } from '../screens/GameResultScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { LeaderboardScreen } from '../screens/LeaderboardScreen';
import { LevelSelectionScreen } from '../screens/LevelSelectionScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { VariantScreen } from '../screens/VariantScreen';
import { ARCILLA_COLORS } from '../theme/arcilla-theme';
import type { RootStackParamList } from './routes';
import { usePrefersReducedMotion } from '../components/ReducedMotionContext';

const Stack = createNativeStackNavigator<RootStackParamList>();

/** Optional initial navigation settings used in tests and deep-entry flows. */
export interface RootNavigatorProps {
  readonly initialRouteName?: keyof RootStackParamList;
  readonly initialResultParams?: GameResultInput;
  readonly variantComponent?: ComponentType<
    NativeStackScreenProps<RootStackParamList, 'Variant'>
  >;
}

/**
 * Application stack navigator declaring home, level selection, variant,
 * settings, account, leaderboard and result routes (D-20). Every route uses the
 * unified Arcilla header inside its screen.
 */
export function RootNavigator({
  initialRouteName = 'Home',
  initialResultParams,
  variantComponent = VariantScreen,
}: RootNavigatorProps = {}) {
  const reducedMotion = usePrefersReducedMotion();
  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName={initialRouteName}
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: ARCILLA_COLORS.surfaceCream },
        }}
      >
        <Stack.Screen name="Home" component={HomeScreen} />
        <Stack.Screen name="LevelSelection" component={LevelSelectionScreen} />
        <Stack.Screen name="Variant" component={variantComponent} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
        <Stack.Screen name="Account" component={AccountScreen} />
        <Stack.Screen name="Leaderboard" component={LeaderboardScreen} />
        <Stack.Screen
          name="GameResult"
          component={GameResultScreen}
          options={{
            animation: reducedMotion ? 'none' : 'fade',
            animationDuration: 350,
          }}
          initialParams={initialResultParams}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
