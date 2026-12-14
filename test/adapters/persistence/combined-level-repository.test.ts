import { CombinedLevelRepositoryTestAPI } from '@test/builders/local-database/level-store-test-apis';

describe('CombinedLevelRepository', () => {
  let api: CombinedLevelRepositoryTestAPI;

  beforeEach(() => {
    api = new CombinedLevelRepositoryTestAPI();
  });

  it('should_list_the_bundled_levels_then_the_downloaded_ones_once_when_both_have_same_id_and_order', async () => {
    // Given (RN-38): level 2 is bundled and was also downloaded with the same id and order.
    api.givenTheBundledLevels(1, 2).givenTheDownloadedLevels(2, 3);

    // When
    await api.whenTheLevelsAreListed();

    // Then
    api.thenTheListIs(1, 2, 3).thenNoConflictWasLogged();
  });

  it('should_list_the_levels_by_order_when_a_downloaded_level_falls_between_bundled_ones', async () => {
    // Given (RN-37): published levels are placed by their order.
    api.givenTheBundledLevels(1, 3).givenTheDownloadedLevels(2);

    // When
    await api.whenTheLevelsAreListed();

    // Then
    api.thenTheListIs(1, 2, 3).thenNoConflictWasLogged();
  });

  it('should_keep_the_bundled_level_and_log_a_warning_when_a_downloaded_level_conflicts_at_the_same_order', async () => {
    // Given (RN-37): a bundled level at order 1 and a conflicting downloaded level with a different id.
    api.givenTheBundledLevels(1, 2).givenAConflictingDownloadedLevelAt(1);

    // When
    await api.whenTheLevelsAreListed();

    // Then
    api.thenTheListIs(1, 2).thenAConflictWasLoggedAtOrder(1);
  });

  it('should_preserve_saved_progress_and_unlock_next_level_when_a_downloaded_level_conflicts_at_the_same_order', async () => {
    // Given (RN-37, RN-19): the player completed bundled level 1 before a conflicting download arrived.
    api
      .givenTheBundledLevels(1, 2)
      .givenAConflictingDownloadedLevelAt(1)
      .givenThePlayerCompletedBundledLevel(1);

    // When
    await api.whenTheLevelSelectionIsLoaded();

    // Then
    api.thenTheSelectionShowsCompletedAndUnlocked(1, 2);
  });

  it('should_keep_the_original_order_and_log_a_warning_when_a_downloaded_level_reuses_a_bundled_id_at_another_order', async () => {
    // Given (RN-37): the server moved an already-bundled id to a different order.
    api.givenTheBundledLevels(1).givenADownloadedLevelReusingBundledId(1, 3);

    // When
    await api.whenTheLevelsAreListed();

    // Then
    api.thenTheListIs(1).thenAConflictWasLoggedForReusedId(1, 3);
  });

  it('should_ignore_conflicts_silently_when_constructed_without_a_conflict_logger', async () => {
    // Given: backward-compatible constructor without logger.
    api
      .givenNoConflictLogger()
      .givenTheBundledLevels(1)
      .givenAConflictingDownloadedLevelAt(1);

    // When
    await api.whenTheLevelsAreListed();

    // Then
    api.thenTheListIs(1);
  });

  it('should_find_a_downloaded_level_by_id_when_it_is_not_bundled', async () => {
    // Given
    api.givenTheBundledLevels(1, 2).givenTheDownloadedLevels(3);

    // When
    await api.whenTheLevelIsLookedUp(3);

    // Then
    api.thenTheLevelFoundIs(3);
  });

  it('should_return_null_when_looking_up_a_conflicting_downloaded_level_id_that_was_ignored', async () => {
    // Given
    api.givenTheBundledLevels(1).givenAConflictingDownloadedLevelAt(1);

    // When
    await api.whenTheConflictingDownloadedLevelIsLookedUp(1);

    // Then
    api.thenNoLevelIsFound();
  });

  it('should_return_null_when_no_source_has_the_level', async () => {
    // Given
    api.givenTheBundledLevels(1).givenTheDownloadedLevels(2);

    // When
    await api.whenTheLevelIsLookedUp(4);

    // Then
    api.thenNoLevelIsFound();
  });
});
