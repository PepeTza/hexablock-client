import { AppState, type AppStateStatus } from 'react-native';

import type {
  AppActivity,
  IAppActivity,
} from '@application/ports/app-activity';

/**
 * React Native's `AppState` statuses as the application sees them. iOS
 * reports `inactive` while switching apps or opening the control centre, so
 * it already counts as the background: the game pauses before it is hidden
 * (RN-07). Other statuses (`unknown`, `extension`) change nothing.
 */
const ACTIVITY_OF: Partial<Record<AppStateStatus, AppActivity>> = {
  active: 'foreground',
  inactive: 'background',
  background: 'background',
};

/** Adapter of `IAppActivity` on React Native's `AppState` (CU-06). */
export class ReactNativeAppActivity implements IAppActivity {
  subscribe(listener: (activity: AppActivity) => void): () => void {
    const subscription = AppState.addEventListener('change', (status) => {
      const activity = ACTIVITY_OF[status];
      if (activity !== undefined) listener(activity);
    });
    return () => subscription.remove();
  }
}
