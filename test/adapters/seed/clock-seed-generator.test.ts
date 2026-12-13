import { ClockSeedGeneratorTestAPI } from '@test/builders/clock-seed/clock-seed-generator-test-api';
import { ClockTimeMother } from '@test/builders/clock-seed/clock-time-mother';

describe('ClockSeedGenerator', () => {
  it('should_draw_the_clock_time_as_an_unsigned_seed_when_a_game_starts', () => {
    // Given
    const api = new ClockSeedGeneratorTestAPI().givenTheClockAdvancedBy(
      ClockTimeMother.aTimeAdvance(),
    );

    // When
    api.whenAGameStarts();

    // Then
    api
      .thenTheSeedIsTheClockTime()
      .thenTheSeedFitsInThirtyTwoBitsWithoutASign();
  });

  it('should_keep_the_seed_within_thirty_two_bits_when_the_clock_time_is_larger', () => {
    // Given
    const api = new ClockSeedGeneratorTestAPI().givenTheClockAdvancedBy(
      ClockTimeMother.aTimeAdvanceBeyondThirtyTwoBits(),
    );

    // When
    api.whenAGameStarts();

    // Then
    api
      .thenTheSeedFitsInThirtyTwoBitsWithoutASign()
      .thenTheSeedIsTheClockTimeModuloThirtyTwoBits();
  });
});
