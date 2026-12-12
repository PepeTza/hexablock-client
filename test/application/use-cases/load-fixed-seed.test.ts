import { LoadFixedSeedTestAPI } from '@test/builders/seed-settings/load-fixed-seed-test-api';

describe('LoadFixedSeedUseCase', () => {
  let api: LoadFixedSeedTestAPI;

  beforeEach(() => {
    api = new LoadFixedSeedTestAPI();
  });

  it('should_return_the_fixed_seed_of_the_variant_when_it_has_one_seed_for_every_game', async () => {
    // Given (D-15)
    api.givenAVariantWithOneSeed().givenTheVariantFixesTheSeed(42);

    // When
    await api.whenTheSeedIsLoaded();

    // Then
    api.thenTheSeedIs(42);
  });

  it('should_return_the_fixed_seed_of_the_level_when_the_variant_has_a_seed_per_level', async () => {
    // Given
    api
      .givenAVariantWithASeedPerLevel()
      .givenTheLevelFixesTheSeed('level-01', 1)
      .givenTheLevelFixesTheSeed('level-02', 2);

    // When
    await api.whenTheSeedIsLoaded('level-02');

    // Then
    api.thenTheSeedIs(2);
  });

  it('should_use_the_variant_seed_when_a_level_is_given_to_a_variant_with_one_seed', async () => {
    // Given
    api.givenAVariantWithOneSeed().givenTheVariantFixesTheSeed(42);

    // When
    await api.whenTheSeedIsLoaded('level-01');

    // Then
    api.thenTheSeedIs(42);
  });

  it('should_return_no_seed_when_the_variant_seed_is_random', async () => {
    // Given (CU-01 A3)
    api.givenAVariantWithOneSeed().givenTheVariantSeedIsRandom();

    // When
    await api.whenTheSeedIsLoaded();

    // Then
    api.thenNoSeedIsReturned();
  });

  it('should_return_no_seed_when_no_seed_is_stored', async () => {
    // Given
    api.givenAVariantWithOneSeed().givenNoSeedIsStored();

    // When
    await api.whenTheSeedIsLoaded();

    // Then
    api.thenNoSeedIsReturned();
  });

  it('should_return_no_seed_when_the_variant_uses_none_even_if_one_is_stored', async () => {
    // Given
    api.givenAVariantWithoutSeed().givenTheVariantFixesTheSeed(42);

    // When
    await api.whenTheSeedIsLoaded();

    // Then
    api.thenNoSeedIsReturned();
  });

  it('should_return_no_seed_when_no_level_is_given_to_a_variant_with_a_seed_per_level', async () => {
    // Given: a seed for the whole variant is stored, but its seeds are per level.
    api.givenAVariantWithASeedPerLevel().givenTheVariantFixesTheSeed(42);

    // When
    await api.whenTheSeedIsLoaded();

    // Then
    api.thenNoSeedIsReturned();
  });
});
