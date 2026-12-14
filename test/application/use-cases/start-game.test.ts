import { StartGameTestAPI } from '@test/builders/start-game/start-game-test-api';

describe('StartGameUseCase', () => {
  let api: StartGameTestAPI;

  beforeEach(() => {
    api = new StartGameTestAPI();
  });

  describe('the seed', () => {
    it('should_start_with_the_fixed_seed_and_no_level_when_the_variant_has_a_fixed_seed', async () => {
      // Given
      api.givenTheVariantHasAFixedSeed(1234);

      // When
      await api.whenTheVariantStarts('hexa-lines');

      // Then
      api.thenItStartsWithTheSeed(1234).thenItStartsWithoutALevel();
    });

    it('should_start_with_a_drawn_seed_when_the_seed_config_is_random', async () => {
      // Given
      api.givenTheSeedConfigIsRandom().givenTheGeneratorDrawsTheSeed(777);

      // When
      await api.whenTheVariantStarts('hexa-lines');

      // Then
      api.thenItStartsWithTheSeed(777);
    });

    it('should_start_with_a_drawn_seed_when_the_seed_config_cannot_be_read', async () => {
      // Given
      api.givenReadingTheSeedConfigFails().givenTheGeneratorDrawsTheSeed(555);

      // When
      await api.whenTheVariantStarts('hexa-lines');

      // Then
      api.thenItStartsWithTheSeed(555);
    });

    it('should_start_with_a_drawn_seed_when_the_variant_has_no_seed_config', async () => {
      // Given
      api.givenTheGeneratorDrawsTheSeed(888);

      // When
      await api.whenTheVariantStarts('hexa-lines');

      // Then
      api.thenItStartsWithTheSeed(888);
    });

    it('should_start_without_a_seed_when_the_variant_uses_none', async () => {
      // Given
      api.givenTheLevelsOf('hexa-fit', 1);

      // When
      await api.whenTheLevelStarts('hexa-fit', 'fit-01');

      // Then
      api.thenItStartsWithoutASeed().thenItStartsTheLevel('fit-01');
    });
  });

  describe('the level', () => {
    it('should_start_the_level_with_its_fixed_seed_when_the_previous_level_was_completed', async () => {
      // Given
      api
        .givenTheLevelsOf('hexa-sort', 2)
        .givenTheLevelWasCompleted('hexa-sort', 'sort-01')
        .givenTheLevelHasAFixedSeed('sort-02', 55);

      // When
      await api.whenTheLevelStarts('hexa-sort', 'sort-02');

      // Then
      api.thenItStartsTheLevel('sort-02').thenItStartsWithTheSeed(55);
    });

    it('should_start_the_next_level_across_an_order_gap_when_the_previous_was_completed', async () => {
      // Given
      api
        .givenTheLevelsAtOrders('hexa-fit', 10, 1, 5)
        .givenTheLevelWasCompleted('hexa-fit', 'fit-01');

      // When
      await api.whenTheLevelStarts('hexa-fit', 'fit-05');

      // Then
      api.thenItStartsTheLevel('fit-05');
    });
  });

  describe('what the factory gets', () => {
    it('should_pass_the_level_definition_to_the_factory_when_a_level_game_starts', async () => {
      // Given
      api.givenTheLevelsOf('hexa-sort', 1);

      // When
      await api.whenTheLevelStarts('hexa-sort', 'sort-01');

      // Then
      api.thenTheFactoryGetsTheLevelDefinition('sort-01');
    });

    it('should_pass_the_start_options_to_the_factory_when_they_are_given', async () => {
      // Given
      api.givenTheStartOptionsNameABoardRadiusOf(3);

      // When
      await api.whenTheVariantStarts('hexa-merge');

      // Then
      api.thenTheFactoryGetsTheStartOptions(3);
    });

    it('should_pass_the_listener_error_handler_to_the_factory_when_a_game_starts', async () => {
      // Given
      api.givenAListenerErrorHandler();

      // When
      await api.whenTheVariantStarts('hexa-lines');

      // Then
      api.thenTheFactoryGetsTheListenerErrorHandler();
    });
  });

  describe('a refused start', () => {
    it('should_refuse_and_start_nothing_when_a_variant_with_levels_gets_no_level', async () => {
      // Given
      api.givenTheLevelsOf('hexa-fit', 2);

      // When
      await api.whenTheVariantStarts('hexa-fit');

      // Then
      api.thenItIsRefused().thenNoGameIsStarted();
    });

    it('should_refuse_and_start_nothing_when_skipping_ahead_across_an_order_gap', async () => {
      // Given
      api
        .givenTheLevelsAtOrders('hexa-fit', 1, 5, 10)
        .givenTheLevelWasCompleted('hexa-fit', 'fit-01');

      // When
      await api.whenTheLevelStarts('hexa-fit', 'fit-10');

      // Then
      api.thenItIsRefused().thenNoGameIsStarted();
    });

    it('should_refuse_and_start_nothing_when_the_level_does_not_exist', async () => {
      // Given
      api.givenTheLevelsOf('hexa-fit', 2);

      // When
      await api.whenTheLevelStarts('hexa-fit', 'fit-99');

      // Then
      api.thenItIsRefused().thenNoGameIsStarted();
    });

    it('should_refuse_and_start_nothing_when_the_previous_level_was_not_completed', async () => {
      // Given
      api.givenTheLevelsOf('hexa-fit', 2);

      // When
      await api.whenTheLevelStarts('hexa-fit', 'fit-02');

      // Then
      api.thenItIsRefused().thenNoGameIsStarted();
    });

    it('should_refuse_and_start_nothing_when_the_previous_level_was_played_but_left_unfinished', async () => {
      // Given
      api
        .givenTheLevelsOf('hexa-fit', 2)
        .givenTheLevelWasLeftUnfinished('hexa-fit', 'fit-01');

      // When
      await api.whenTheLevelStarts('hexa-fit', 'fit-02');

      // Then
      api.thenItIsRefused().thenNoGameIsStarted();
    });

    it('should_refuse_and_start_nothing_when_the_level_is_missing_from_its_variant_list', async () => {
      // Given
      api
        .givenTheLevelsOf('hexa-fit', 1)
        .givenALevelMissingFromTheListOf('hexa-fit', 7);

      // When
      await api.whenTheLevelStarts('hexa-fit', 'fit-07');

      // Then
      api.thenItIsRefused().thenNoGameIsStarted();
    });
  });
});
