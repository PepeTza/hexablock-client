import { sortFlightLayout } from '@frameworks/ui/layout/sort-chip-flight';
import { SortChipFlightTestAPI } from '@test/builders/ui-layout/sort-chip-flight-test-api';

describe('sortChipFlightWindow', () => {
  let api: SortChipFlightTestAPI;

  beforeEach(() => {
    api = new SortChipFlightTestAPI();
  });

  it('should_take_off_the_first_chip_at_zero_and_land_the_last_at_one_when_the_stack_has_two', () => {
    // Given
    api.givenAStackOf(2);

    // When
    api.whenEveryChipFlightIsPlanned();

    // Then
    api
      .thenTheFirstChipTakesOffAtZeroAndTheLastLandsAtOne()
      .thenChipsTakeOffAndLandInOrder();
  });

  it('should_keep_ordered_takeoffs_and_a_positive_flight_time_when_the_stack_is_tall', () => {
    // Given
    api.givenATallStack();

    // When
    api.whenEveryChipFlightIsPlanned();

    // Then
    api.thenChipsTakeOffAndLandInOrder().thenEveryChipFliesForSomeTime();
  });

  it('should_fly_the_whole_range_when_the_stack_has_one_chip', () => {
    // Given
    api.givenAStackOf(1);

    // When
    api.whenEveryChipFlightIsPlanned();

    // Then
    api.thenTheChipFliesTheWholeRange();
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
