import { FitLevelValidatorTestAPI } from '@test/builders/fit-game/fit-level-validator-test-api';

describe('Hexa Fit solver and cover cache', () => {
  let api: FitLevelValidatorTestAPI;

  beforeEach(() => {
    api = new FitLevelValidatorTestAPI();
  });

  it('should_solve_twelve_identical_pieces_within_budget_when_they_cover_a_row', () => {
    // Given
    api.givenTwelveIdenticalStraightTriplesOnARow();

    // When
    api.whenTheLevelIsValidated();

    // Then
    api.thenTheSolutionCoversTheFigure().thenItFinishedWithinMs(1500);
  });

  it('should_reject_twelve_identical_pieces_within_budget_when_figure_has_no_cover', () => {
    // Given
    api.givenTwelveIdenticalStraightTriplesOnAnUnsolvableFigure();

    // When
    api.whenTheLevelIsValidated();

    // Then
    api.thenTheRefusalNames('spec.figure').thenItFinishedWithinMs(1500);
  });

  it('should_reuse_the_cached_solution_with_fresh_figure_order_and_thresholds_when_reading_after_validation', () => {
    // Given
    api.givenUpdatedStarThresholds(900, 1200);

    // When
    api.whenTheSpecIsValidatedAndReadWithReversedFigureAndUpdatedThresholds();

    // Then
    api.thenTheReadingReusedTheCachedSolutionWithUpdatedThresholdsAndCellOrder();
  });

  it('should_re_solve_and_refresh_cache_when_validating_a_previously_cached_spec', () => {
    // Given
    api.givenUpdatedStarThresholds(500, 800);

    // When
    api.whenTheSpecIsValidatedReadAndRevalidated();

    // Then
    api.thenRevalidationSolvedFreshAndUpdatedTheCachedSolution();
  });

  it('should_reject_invalid_star_thresholds_before_cache_lookup_when_cover_is_cached', () => {
    // Given
    api.givenUpdatedStarThresholds(800, 800);

    // When
    api.whenTheCachedFigureIsReadWithInvalidThresholds();

    // Then
    api.thenTheReadingIsRefusedNaming('spec.starThresholds');
  });

  it('should_evict_the_oldest_cached_cover_when_more_than_128_distinct_specs_are_validated', () => {
    // Given
    api.givenDistinctValidSpecs(135);

    // When
    api.whenAllDistinctSpecsAreValidatedAndBoundariesAreReread();

    // Then
    api.thenTheOldestSpecWasEvictedWhileTheNewestRemainedCached();
  });

  it('should_keep_a_recently_read_cover_and_evict_the_least_recently_used_when_cache_overflows', () => {
    // Given
    api
      .givenDistinctValidSpecs(129)
      .givenTheOldestCachedSpecIsReadBeforeOverflow();

    // When
    api.whenAllDistinctSpecsAreValidatedAndBoundariesAreReread();

    // Then
    api.thenTheTouchedOldestSpecRemainedCachedWhileTheNextOldestWasEvicted();
  });
});
