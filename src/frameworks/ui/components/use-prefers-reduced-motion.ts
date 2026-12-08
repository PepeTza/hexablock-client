import { useEffect, useState } from 'react';
import { AccessibilityInfo, AppState } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

/**
 * Tracks system Reduce Motion across iOS, Android, and Web, refreshing on
 * `reduceMotionChanged` and when the app returns to foreground so toggling
 * Android's "Remove animations" takes effect without restarting the process.
 */
export function usePrefersReducedMotion(): boolean {
  const initialReduced = useReducedMotion();
  const [reduced, setReduced] = useState<boolean>(initialReduced);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      void AccessibilityInfo.isReduceMotionEnabled()
        .then((enabled) => {
          if (active) setReduced(enabled);
        })
        .catch(() => undefined);
    };
    refresh();
    const motionSub = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (enabled) => {
        setReduced(enabled);
      },
    );
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        refresh();
      }
    });
    return () => {
      active = false;
      motionSub.remove();
      appStateSub.remove();
    };
  }, []);

  return reduced;
}
