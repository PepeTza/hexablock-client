import type { BoardPoint } from '@adapters/presentation/board/board-projection';
import { useEffect, useRef } from 'react';
import { Easing, withTiming, type SharedValue } from 'react-native-reanimated';

const RETURN_MS = 175;

export function useDragReturn(
  x: SharedValue<number>,
  y: SharedValue<number>,
  reduced: boolean,
  pickup?: SharedValue<number>,
) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function cancelReturn() {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }

  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );

  function returnTo(origin: BoardPoint, done: () => void) {
    cancelReturn();
    if (reduced) {
      done();
      return;
    }
    const timing = { duration: RETURN_MS, easing: Easing.out(Easing.cubic) };
    if (pickup) pickup.value = withTiming(0, timing);
    x.value = withTiming(origin.x, timing);
    y.value = withTiming(origin.y, timing);
    timer.current = setTimeout(() => {
      timer.current = null;
      done();
    }, RETURN_MS);
  }

  return { cancelReturn, returnTo };
}
