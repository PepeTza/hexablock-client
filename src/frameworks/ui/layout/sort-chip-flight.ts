/** Normalized flight times, with enough separation to see each chip travel. */
export function sortChipFlightWindow(index: number, count: number) {
  if (count <= 1) return { start: 0, end: 1 };
  const spread = Math.min(0.72, (count - 1) * 0.38);
  const start = (index / (count - 1)) * spread;
  return { start, end: index === count - 1 ? 1 : 1 - spread + start };
}
