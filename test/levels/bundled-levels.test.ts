import { BundledLevelsTestBuilder } from '@test/builders/bundled-levels-test-builder';

/** Hexa Sort ships with 10 levels (implementation plan §2, I3). */
const SORT_LEVEL_COUNT = 10;

describe('Bundled Hexa Sort levels', () => {
  it('should_pass_the_game_validator_when_a_sort_level_is_bundled', () => {
    // Arrange
    const levels = new BundledLevelsTestBuilder().givenTheBundledLevelsOf(
      'hexa-sort',
    );

    // Act
    levels.whenTheyAreValidated();

    // Assert
    levels.thenEveryLevelIsValid();
  });

  it('should_name_each_file_after_its_order_when_sort_levels_are_bundled', () => {
    // Arrange
    const levels = new BundledLevelsTestBuilder().givenTheBundledLevelsOf(
      'hexa-sort',
    );

    // Act
    levels.whenTheyAreRead();

    // Assert
    levels.thenEachFileHoldsTheLevelOfItsOrder();
  });

  it('should_hold_ten_levels_ordered_1_to_10_when_sort_levels_are_bundled', () => {
    // Arrange
    const levels = new BundledLevelsTestBuilder().givenTheBundledLevelsOf(
      'hexa-sort',
    );

    // Act
    levels.whenTheyAreRead();

    // Assert
    levels.thenThereAre(SORT_LEVEL_COUNT);
    levels.thenEachFileHoldsTheLevelOfItsOrder();
  });

  it('should_not_lower_colours_or_goals_when_a_sort_level_follows_another', () => {
    // Arrange
    const levels = new BundledLevelsTestBuilder().givenTheBundledLevelsOf(
      'hexa-sort',
    );

    // Act
    levels.whenTheyAreRead();

    // Assert
    levels.thenNoSortLevelLowersTheColoursOrGoalsOfThePreviousOne();
  });
});
