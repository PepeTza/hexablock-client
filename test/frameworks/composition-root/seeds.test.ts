import { AppSeedsTestAPI } from '@test/builders/app-wiring/app-seeds-test-api';

describe('the seeds of the composition root', () => {
  let seeds: AppSeedsTestAPI;

  beforeEach(() => {
    seeds = new AppSeedsTestAPI();
  });

  afterEach(() => {
    seeds.close();
  });

  it('should_give_a_game_the_fixed_seed_of_its_level_when_the_variant_has_a_seed_per_level', async () => {
    // Given
    seeds
      .givenTheAdminFixedTheSeed(11, 'first')
      .givenTheAdminFixedTheSeed(22, 'second');

    // When
    await seeds.whenTheSeedOfALevelIsLoaded('second');

    // Then
    seeds.thenTheSeedIs(22);
  });

  it('should_start_a_hexa_sort_level_with_the_fixed_seed_when_the_admin_fixed_a_seed_for_it', async () => {
    // Given
    seeds.givenTheAdminFixedTheSeed(4242, 'first');

    // When
    await seeds.whenTheFirstSortLevelStarts();

    // Then
    seeds
      .thenTheSeedIs(4242)
      .thenTheGameStartedWithThatSeedAndTheGoalsOfItsLevel();
  });

  it('should_use_a_random_seed_when_the_seed_lookup_fails', async () => {
    // Given
    seeds.givenTheAdminFixedTheSeed(4242, 'first').givenReadingTheSeedsFails();

    // When
    await seeds.whenTheFirstSortLevelStarts();

    // Then
    seeds.thenNoSeedIsFixed().thenTheGameStartedWithASeedOfItsOwn();
  });
});
