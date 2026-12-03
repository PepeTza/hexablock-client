import {
  A_SORT_SPEC,
  aSortLevel,
  cell,
  SortVariantFactoryTestBuilder,
} from '@test/builders/sort-variant-factory-test-builder';

describe('SortVariantFactory', () => {
  it('should_start_the_board_of_the_chosen_level_when_a_sort_level_starts', () => {
    // Arrange
    const factory = new SortVariantFactoryTestBuilder();

    // Act
    const game = factory.whenTheLevelStarts(aSortLevel(1));

    // Assert: the level's stacks and blocked cell, not a fixed demo board.
    expect(game.board.cellAt(cell(0, -2))?.chips).toEqual([0, 0, 1]);
    expect(game.board.cellAt(cell(0, 2))?.chips).toEqual([1, 1]);
    expect(game.board.contains(cell(0, 0))).toBe(false);
    expect(game.board.shape.size).toBe(18);
  });

  it('should_refuse_to_start_when_the_level_spec_is_invalid', () => {
    // Arrange
    const factory = new SortVariantFactoryTestBuilder();
    const level = aSortLevel(1, { ...A_SORT_SPEC, goals: 0 });

    // Act
    const start = () => factory.whenTheLevelStarts(level);

    // Assert
    expect(start).toThrow(
      new RangeError(
        'Hexa Sort level sort-01 is invalid: spec.goals: Expected an integer from 1 to 99',
      ),
    );
  });

  it('should_report_the_next_level_when_a_sort_level_is_won_the_first_time', () => {
    // Arrange: listed out of order on purpose.
    const factory = new SortVariantFactoryTestBuilder().givenTheBundledLevels(
      aSortLevel(2),
      aSortLevel(1),
      aSortLevel(3),
    );

    // Act
    const next = factory.whenTheLevelIsWonTheFirstTime('sort-02');

    // Assert
    expect(next).toBe('sort-03');
  });

  it('should_report_no_next_level_when_the_last_level_is_won', () => {
    // Arrange
    const factory = new SortVariantFactoryTestBuilder().givenTheBundledLevels(
      aSortLevel(1),
      aSortLevel(2),
    );

    // Act
    const next = factory.whenTheLevelIsWonTheFirstTime('sort-02');

    // Assert
    expect(next).toBeNull();
  });
});
