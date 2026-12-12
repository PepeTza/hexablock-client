import {
  LoadSeedConfigsTestAPI,
  SaveSeedConfigTestAPI,
} from '@test/builders/seed-settings/seed-settings-test-api';

describe('SaveSeedConfigUseCase', () => {
  let api: SaveSeedConfigTestAPI;

  beforeEach(() => {
    api = new SaveSeedConfigTestAPI();
  });

  it.each([0, 42, 0xffffffff])(
    'should_save_the_fixed_seed_of_the_level_when_the_seed_is_%s',
    async (value) => {
      // Given (CU-18)
      api.givenAVariantWithASeedPerLevel();

      // When
      await api.whenTheAdminSavesAFixedSeed(value, 'level-01');

      // Then
      api.thenTheServerSavedTheFixedSeed(value, 'level-01');
    },
  );

  it.each([-1, 1.5, 2 ** 32])(
    'should_refuse_a_fixed_seed_outside_the_unsigned_integer_range_when_it_is_%s',
    async (value) => {
      // Given
      api.givenAVariantWithOneSeed();

      // When
      await api.whenTheAdminSavesAFixedSeed(value);

      // Then
      api.thenItIsRefusedAs('invalid-input').thenNothingIsSaved();
    },
  );

  it.each([
    ['missing', undefined],
    ['blank', ' '],
  ])(
    'should_require_a_level_when_the_variant_has_a_seed_per_level_and_the_level_is_%s',
    async (_, levelId) => {
      // Given
      api.givenAVariantWithASeedPerLevel();

      // When
      await api.whenTheAdminSavesARandomSeed(levelId);

      // Then
      api.thenItIsRefusedAs('invalid-input').thenNothingIsSaved();
    },
  );

  it('should_refuse_a_level_when_the_variant_has_one_seed_for_every_game', async () => {
    // Given
    api.givenAVariantWithOneSeed();

    // When
    await api.whenTheAdminSavesARandomSeed('level-01');

    // Then
    api.thenItIsRefusedAs('invalid-input').thenNothingIsSaved();
  });

  it('should_refuse_saving_when_the_variant_has_no_seed', async () => {
    // Given
    api.givenAVariantWithoutSeed();

    // When
    await api.whenTheAdminSavesARandomSeed();

    // Then
    api.thenItIsRefusedAs('invalid-input').thenNothingIsSaved();
  });

  it('should_refuse_saving_when_the_app_does_not_know_the_game', async () => {
    // Given
    api.givenAGameTheAppDoesNotKnow();

    // When
    await api.whenTheAdminSavesARandomSeed();

    // Then
    api.thenItIsRefusedAs('invalid-input').thenNothingIsSaved();
  });

  it('should_keep_the_forbidden_answer_when_the_server_denies_the_save', async () => {
    // Given
    api.givenAVariantWithOneSeed().givenTheServerDeniesSaving();

    // When
    await api.whenTheAdminSavesARandomSeed();

    // Then
    api.thenItIsRefusedAs('forbidden');
  });
});

describe('LoadSeedConfigsUseCase', () => {
  let api: LoadSeedConfigsTestAPI;

  beforeEach(() => {
    api = new LoadSeedConfigsTestAPI();
  });

  it('should_return_the_configurations_of_the_game_when_the_admin_selects_it', async () => {
    // Given (CU-18)
    api.givenAVariantWithASeedPerLevel();

    // When
    await api.whenTheAdminOpensTheSeedSettings();

    // Then
    api.thenTheConfigsOfThatGameAreReturned();
  });

  it('should_not_ask_the_server_when_the_game_has_no_seed', async () => {
    // Given
    api.givenAVariantWithoutSeed();

    // When
    await api.whenTheAdminOpensTheSeedSettings();

    // Then
    api.thenItIsRefusedAs('invalid-input').thenTheServerIsNotAsked();
  });
});
