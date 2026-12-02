import { BundledLevelsTestBuilder } from '@test/builders/bundled-levels-test-builder';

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
});
