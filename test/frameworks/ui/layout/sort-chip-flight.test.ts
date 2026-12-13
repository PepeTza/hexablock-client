import {
  sortChipFlightWindow,
  sortFlightLayout,
} from '@frameworks/ui/layout/sort-chip-flight';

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

it('bounds each arc even with tall stacks on the top row', () => {
  const layout = sortFlightLayout(
    { x: 100, y: 0 },
    { x: 60, y: 0 },
    20,
    12,
    9,
    8,
  );
  expect(layout.arcs).toHaveLength(8);
  for (const { fromY, midY, toY } of layout.arcs) {
    expect(midY).toBeCloseTo(fromY + (toY - fromY) * 0.52 - 9.6);
    for (const y of [fromY, midY, toY]) {
      expect(y - 20).toBeGreaterThanOrEqual(layout.top);
      expect(y + 20).toBeLessThanOrEqual(layout.top + layout.height);
    }
  }
  expect(layout.left).toBe(40);
  expect(layout.width).toBe(80);
});
it('flies from the top of the source to the first free layer of the target', () => {
  const { arcs } = sortFlightLayout(
    { x: 0, y: 10 },
    { x: 30, y: 50 },
    10,
    3,
    1,
    2,
  );
  expect(arcs[0]?.fromY).toBeCloseTo(7.4);
  expect(arcs[1]?.fromY).toBeCloseTo(8.7);
  expect(arcs[0]?.toY).toBeCloseTo(48.7);
  expect(arcs[1]?.toY).toBeCloseTo(47.4);
});
