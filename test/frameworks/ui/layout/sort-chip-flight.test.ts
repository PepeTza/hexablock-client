import { sortChipFlightWindow } from '@frameworks/ui/layout/sort-chip-flight';

describe('sortChipFlightWindow', () => {
  it('gives a pair distinct takeoff and landing windows', () => {
    const first = sortChipFlightWindow(0, 2);
    const second = sortChipFlightWindow(1, 2);

    expect(first.start).toBe(0);
    expect(second.start).toBeGreaterThanOrEqual(0.35);
    expect(first.end).toBeLessThan(second.end);
    expect(second.end).toBe(1);
  });

  it('keeps a positive flight time and ordered takeoffs in a tall stack', () => {
    const windows = Array.from({ length: 12 }, (_, index) =>
      sortChipFlightWindow(index, 12),
    );

    expect(windows.every(({ start, end }) => end > start)).toBe(true);
    expect(new Set(windows.map(({ start }) => start)).size).toBe(12);
    expect(windows.at(-1)?.end).toBeCloseTo(1);
  });
});
