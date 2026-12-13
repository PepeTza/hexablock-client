import type { BoardPoint } from '@adapters/presentation/board/board-projection';
import { useCallback } from 'react';
import {
  Easing,
  type SharedValue,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

const MAX_TILT = Math.PI / 90;

/** Ease the visual handoff once. Gesture coordinates remain live for hit testing. */
export function usePiecePickup(
  x: SharedValue<number>,
  y: SharedValue<number>,
  reducedMotion: boolean,
) {
  const origin = useSharedValue<BoardPoint>({ x: 0, y: 0 });
  const pickup = useSharedValue(1);
  const rotation = useSharedValue(0);
  const startPickup = useCallback(
    (x: number, y: number) => {
      'worklet';
      if (reducedMotion) return;
      origin.value = { x, y };
      pickup.value = 0;
      pickup.value = withTiming(1, {
        duration: 145,
        easing: Easing.out(Easing.cubic),
      });
      const sway = { duration: 460, easing: Easing.inOut(Easing.sin) };
      rotation.value = 0;
      rotation.value = withSequence(
        withTiming(-MAX_TILT, { ...sway, duration: 230 }),
        withRepeat(withTiming(MAX_TILT, sway), -1, true),
      );
    },
    [origin, pickup, reducedMotion, rotation],
  );

  const finishPickup = useCallback(() => {
    'worklet';
    pickup.value = 1;
    rotation.value = reducedMotion ? 0 : withTiming(0, { duration: 95 });
  }, [pickup, reducedMotion, rotation]);

  const visualX = useDerivedValue(() =>
    reducedMotion
      ? x.value
      : origin.value.x + (x.value - origin.value.x) * pickup.value,
  );
  const visualY = useDerivedValue(() =>
    reducedMotion
      ? y.value
      : origin.value.y + (y.value - origin.value.y) * pickup.value,
  );
  const lift = useDerivedValue(() => (reducedMotion ? 0 : -4 * pickup.value));
  return {
    startPickup,
    finishPickup,
    visualX,
    visualY,
    rotation,
    lift,
    pickup,
  };
}
