export const CLEAR_DURATION = 275;
// The original shared Keyframe used its last assigned delay for the entire clear.
export function clearGroupDelay(count: number) {
  return Math.max(0, Math.min(count - 1, 7)) * 13;
}

export function clearTileFrame(elapsed: number, delay: number) {
  'worklet';
  const time = elapsed - delay;
  const peak = CLEAR_DURATION * 0.32;
  if (time <= 0) return { scale: 1, opacity: 1 };
  if (time <= peak) return { scale: 1 + 0.07 * (time / peak), opacity: 1 };
  if (time >= CLEAR_DURATION) return { scale: 0.35, opacity: 0 };
  const fade = (time - peak) / (CLEAR_DURATION - peak);
  return { scale: 1.07 - 0.72 * fade, opacity: 1 - fade };
}
