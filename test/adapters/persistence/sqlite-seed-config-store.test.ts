import { SeedConfigStoreTestAPI } from '@test/builders/local-database/seed-config-store-test-api';

describe('SqliteSeedConfigStore', () => {
  let api: SeedConfigStoreTestAPI;

  beforeEach(() => {
    api = new SeedConfigStoreTestAPI();
  });

  it('should_return_null_when_no_configuration_was_downloaded', async () => {
    // Given (RN-05, CU-01 A3): nothing downloaded.

    // When
    await api.whenTheConfigurationIsRead('hexa-lines');

    // Then
    api.thenNoConfigurationIsFound();
  });

  it('should_return_each_levels_configuration_when_sort_entries_are_stored', async () => {
    // Given (CU-15 step 5): nothing stored.

    // When
    await api.whenTheSortSeedsAreStored();

    // Then
    api
      .thenTheSortLevelHasTheFixedSeed('sort-1', 42)
      .thenTheSortLevelUsesRandomSeeds('sort-2');
  });

  it('should_drop_the_previous_entries_when_the_configuration_is_replaced', async () => {
    // Given
    api
      .givenTheVariantHadTheFixedSeed('hexa-lines', 7)
      .givenTheVariantHadTheFixedSeed('hexa-merge', 8);

    // When
    await api.whenTheVariantIsSetToRandomSeeds('hexa-lines');

    // Then: only that variant changes.
    api
      .thenTheVariantUsesRandomSeeds('hexa-lines')
      .thenTheVariantHasTheFixedSeed('hexa-merge', 8);
  });

  it('should_say_it_changed_when_a_new_configuration_is_stored', async () => {
    // Given: nothing stored.

    // When
    await api.whenTheSortSeedsAreStored();

    // Then
    api.thenItSaysItChanged();
  });

  it('should_say_nothing_changed_when_the_same_configuration_is_stored_again', async () => {
    // Given
    api.givenTheSortSeedsWereStored();

    // When
    await api.whenTheSortSeedsAreStored();

    // Then
    api.thenItSaysNothingChanged();
  });

  it('should_fail_when_a_stored_seed_configuration_is_corrupt', async () => {
    // Given
    api.givenAStoredConfigurationIsCorrupt();

    // When
    await api.whenTheConfigurationIsRead('hexa-lines');

    // Then
    api.thenItFailsNaming('corrupt');
  });
});
