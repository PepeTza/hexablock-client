import { SortLevelTestBuilder } from '@test/builders/sort-level-test-builder';

describe('SortLevelValidator', () => {
  it('should_accept_the_level_when_it_follows_the_spec_v1', () => {
    // Arrange
    const level = new SortLevelTestBuilder();

    // Act
    level.whenTheLevelIsValidated();

    // Assert
    level.thenTheLevelIsValid();
  });

  it('should_give_the_game_the_cells_tray_and_goals_when_the_spec_is_read', () => {
    // Arrange
    const level = new SortLevelTestBuilder();

    // Act
    level.whenTheSpecIsRead();

    // Assert
    level.thenTheGameReadsTheSpec();
  });

  it('should_reject_the_level_when_it_belongs_to_another_game', () => {
    // Arrange
    const level = new SortLevelTestBuilder().givenTheGame('hexa-fit');

    // Act
    level.whenTheLevelIsValidated();

    // Assert
    level.thenTheErrorIsAt('gameId');
  });

  it('should_reject_the_level_when_its_schema_version_is_unknown', () => {
    // Arrange
    const level = new SortLevelTestBuilder().givenTheSchemaVersion(2);

    // Act
    level.whenTheLevelIsValidated();

    // Assert
    level.thenTheErrorIsAt('schemaVersion');
  });

  it.each([
    { case: 'an unknown field', name: 'notes', value: 'extra' },
    { case: 'a missing field', name: 'goals', value: undefined },
  ])('should_reject_the_spec_when_it_has_$case', ({ name, value }) => {
    // Arrange
    const level = new SortLevelTestBuilder().givenTheSpecField(name, value);

    // Act
    level.whenTheLevelIsValidated();

    // Assert
    level.thenTheErrorIsAt('spec');
  });

  it.each([
    { field: 'spec.blocked', name: 'blocked', value: null },
    { field: 'spec.initialStacks', name: 'initialStacks', value: 'none' },
    {
      field: 'spec.initialStacks[0].chips',
      name: 'initialStacks',
      value: [{ cell: { q: 1, r: -1 }, chips: 3 }],
    },
  ])(
    'should_reject_a_value_that_is_not_a_list_at_$field',
    ({ field, name, value }) => {
      // Arrange
      const level = new SortLevelTestBuilder().givenTheSpecField(name, value);

      // Act
      level.whenTheLevelIsValidated();

      // Assert
      level.thenTheErrorIsAt(field);
    },
  );

  it('should_reject_the_radius_when_it_is_not_2', () => {
    // Arrange
    const level = new SortLevelTestBuilder().givenTheSpecField('radius', 3);

    // Act
    level.whenTheLevelIsValidated();

    // Assert
    level.thenTheErrorIsAt('spec.radius');
  });

  it.each([1, 9, 2.5])(
    'should_reject_the_colors_when_they_are_%p',
    (colors) => {
      // Arrange
      const level = new SortLevelTestBuilder().givenTheSpecField(
        'colors',
        colors,
      );

      // Act
      level.whenTheLevelIsValidated();

      // Assert
      level.thenTheErrorIsAt('spec.colors');
    },
  );

  it('should_reject_a_cell_when_it_is_not_a_coordinate', () => {
    // Arrange
    const level = new SortLevelTestBuilder().givenTheSpecField('blocked', [
      { q: 0, r: 0, s: 0 },
    ]);

    // Act
    level.whenTheLevelIsValidated();

    // Assert
    level.thenTheErrorIsAt('spec.blocked[0]');
  });

  it('should_reject_a_cell_when_it_is_outside_the_board', () => {
    // Arrange
    const level = new SortLevelTestBuilder().givenTheSpecField('blocked', [
      { q: 3, r: 0 },
    ]);

    // Act
    level.whenTheLevelIsValidated();

    // Assert
    level.thenTheErrorIsAt('spec.blocked[0]');
  });

  it('should_reject_a_cell_when_it_is_both_blocked_and_holding_a_stack', () => {
    // Arrange
    const level = new SortLevelTestBuilder().givenTheStacks({
      cell: { q: 0, r: 0 },
      chips: [0],
    });

    // Act
    level.whenTheLevelIsValidated();

    // Assert
    level.thenTheErrorIsAt('spec.initialStacks[0].cell');
  });

  it('should_reject_an_initial_stack_when_it_has_an_unknown_field', () => {
    // Arrange
    const level = new SortLevelTestBuilder().givenTheStacks({
      cell: { q: 1, r: -1 },
      chips: [0],
      height: 1,
    });

    // Act
    level.whenTheLevelIsValidated();

    // Assert
    level.thenTheErrorIsAt('spec.initialStacks[0]');
  });

  it.each([
    { case: 'no chips', chips: [] },
    { case: 'ten chips', chips: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  ])('should_reject_an_initial_stack_when_it_has_$case', ({ chips }) => {
    // Arrange
    const level = new SortLevelTestBuilder().givenTheStacks({
      cell: { q: 1, r: -1 },
      chips,
    });

    // Act
    level.whenTheLevelIsValidated();

    // Assert
    level.thenTheErrorIsAt('spec.initialStacks[0].chips');
  });

  it.each([-1, 4, 0.5])(
    'should_reject_a_chip_when_its_color_is_%p_with_4_colors',
    (chip) => {
      // Arrange
      const level = new SortLevelTestBuilder().givenTheStacks({
        cell: { q: 1, r: -1 },
        chips: [0, chip],
      });

      // Act
      level.whenTheLevelIsValidated();

      // Assert
      level.thenTheErrorIsAt('spec.initialStacks[0].chips[1]');
    },
  );

  it.each([
    { case: 'offers two stacks', name: 'size', value: 2 },
    { case: 'starts below one chip', name: 'minHeight', value: 0 },
    { case: 'ends below its start', name: 'maxHeight', value: 1 },
    { case: 'goes above nine chips', name: 'maxHeight', value: 10 },
    {
      case: 'mixes more colors than exist',
      name: 'maxColorsPerStack',
      value: 5,
    },
    { case: 'mixes no color', name: 'maxColorsPerStack', value: 0 },
    { case: 'has an unknown field', name: 'colors', value: 4 },
  ])('should_reject_the_tray_when_it_$case', ({ name, value }) => {
    // Arrange
    const level = new SortLevelTestBuilder().givenTheTrayField(name, value);

    // Act
    level.whenTheLevelIsValidated();

    // Assert
    level.thenTheErrorIsAt(
      name === 'colors' ? 'spec.tray' : `spec.tray.${name}`,
    );
  });

  it.each([0, 100])('should_reject_the_goals_when_they_are_%p', (goals) => {
    // Arrange
    const level = new SortLevelTestBuilder().givenTheSpecField('goals', goals);

    // Act
    level.whenTheLevelIsValidated();

    // Assert
    level.thenTheErrorIsAt('spec.goals');
  });

  it('should_reject_the_level_when_no_free_cell_is_left', () => {
    // Arrange
    const level = new SortLevelTestBuilder().givenEveryFreeCellIsBlocked();

    // Act
    level.whenTheLevelIsValidated();

    // Assert
    level.thenTheErrorIsAt('spec');
  });
});
