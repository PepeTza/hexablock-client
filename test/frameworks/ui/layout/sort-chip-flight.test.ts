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
