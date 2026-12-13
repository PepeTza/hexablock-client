import { BundledLevelsTestAPI } from '@test/builders/bundled-levels/bundled-levels-test-api';

describe('Bundled Hexa Fit levels', () => {
  it('should_pass_the_game_validator_when_a_fit_level_is_bundled', () => {
    // Given
    const levels = new BundledLevelsTestAPI().givenTheBundledFitLevels();

    // When
    levels.whenTheyAreValidated();

    // Then
    levels.thenEveryLevelIsValid();
  });

  it('should_name_each_file_after_its_order_when_fit_levels_are_bundled', () => {
    // Given
    const levels = new BundledLevelsTestAPI().givenTheBundledFitLevels();

    // When
    levels.whenTheyAreRead();

    // Then
    levels.thenEachFileHoldsTheLevelOfItsOrder();
  });

  it('should_hold_fifteen_levels_when_fit_levels_are_bundled', () => {
    // Given
    const levels = new BundledLevelsTestAPI().givenTheBundledFitLevels();

    // When
    levels.whenTheyAreRead();

    // Then
    levels.thenThereAreAsManyLevelsAsRequired();
  });

  it('should_not_lower_figure_size_when_a_fit_level_follows_another', () => {
    // Given
    const levels = new BundledLevelsTestAPI().givenTheBundledFitLevels();

    // When
    levels.whenTheyAreRead();

    // Then
    levels.thenNoFitLevelLowersTheFigureSizeOfThePreviousOne();
  });
});

describe('Bundled Hexa Sort levels', () => {
  it('should_pass_the_game_validator_when_a_sort_level_is_bundled', () => {
    // Given
    const levels = new BundledLevelsTestAPI().givenTheBundledSortLevels();

    // When
    levels.whenTheyAreValidated();

    // Then
    levels.thenEveryLevelIsValid();
  });

  it('should_name_each_file_after_its_order_when_sort_levels_are_bundled', () => {
    // Given
    const levels = new BundledLevelsTestAPI().givenTheBundledSortLevels();

    // When
    levels.whenTheyAreRead();

    // Then
    levels.thenEachFileHoldsTheLevelOfItsOrder();
  });

  it('should_hold_ten_levels_when_sort_levels_are_bundled', () => {
    // Given
    const levels = new BundledLevelsTestAPI().givenTheBundledSortLevels();

    // When
    levels.whenTheyAreRead();

    // Then
    levels.thenThereAreAsManyLevelsAsRequired();
  });

  it('should_not_lower_colours_or_goals_when_a_sort_level_follows_another', () => {
    // Given
    const levels = new BundledLevelsTestAPI().givenTheBundledSortLevels();

    // When
    levels.whenTheyAreRead();

    // Then
    levels.thenNoSortLevelLowersTheColoursOrGoalsOfThePreviousOne();
  });
});
