import { useCallback } from 'react';
import {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { ARCILLA_MOTION } from '../theme/arcilla-theme';
import { playPlacementHaptics } from './placement-haptics';
import { usePrefersReducedMotion } from './ReducedMotionContext';

/**
 * Tactile motion feedback for game boards: subtle scale pulse on valid moves
 * and short horizontal shake on rejections, disabled when reduced motion is on.
 */
export function useBoardFeedbackMotion() {
  const reducedMotion = usePrefersReducedMotion();
  const scale = useSharedValue(1);
  const offsetX = useSharedValue(0);

  const triggerPlace = useCallback(
    (haptic = true) => {
      if (haptic) playPlacementHaptics();
      if (reducedMotion) return;
      const stepMs = Math.round(ARCILLA_MOTION.placementMs / 2);
      const easing = Easing.out(Easing.cubic);
      scale.value = withSequence(
        withTiming(1.006, { duration: stepMs, easing }),
        withTiming(1, { duration: stepMs, easing }),
      );
    },
    [reducedMotion, scale],
  );

  const triggerReject = useCallback(() => {
    if (reducedMotion) return;
    const stepMs = Math.round(ARCILLA_MOTION.rejectionMs / 4);
    offsetX.value = withSequence(
      withTiming(-6, { duration: stepMs }),
      withTiming(6, { duration: stepMs }),
      withTiming(-4, { duration: stepMs }),
      withTiming(0, { duration: stepMs }),
    );
  }, [offsetX, reducedMotion]);

  const boardMotionStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: offsetX.value }, { scale: scale.value }],
  }));

  return { boardMotionStyle, triggerPlace, triggerReject };
}
