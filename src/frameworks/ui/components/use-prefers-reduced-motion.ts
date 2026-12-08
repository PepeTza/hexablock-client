import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

/**
 * Combines Reanimated's `useReducedMotion` with React Native's
 * `AccessibilityInfo.isReduceMotionEnabled` so Android `animator_duration_scale=0`,
 * iOS Reduce Motion, and Web `prefers-reduced-motion` all settle immediately.
 */
export function usePrefersReducedMotion(): boolean {
  const reanimatedReduced = useReducedMotion();
  const [a11yReduced, setA11yReduced] = useState(false);

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setA11yReduced(enabled);
      })
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (enabled) => {
        setA11yReduced(enabled);
      },
    );
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return reanimatedReduced || a11yReduced;
}
