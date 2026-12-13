import { ProgressRepositoryTestAPI } from '@test/builders/local-database/progress-repository-test-api';

describe('SqliteProgressRepository', () => {
  let api: ProgressRepositoryTestAPI;

  beforeEach(() => {
    api = new ProgressRepositoryTestAPI();
  });

  it('should_return_null_when_the_variant_was_never_saved', async () => {
    // Given: nothing saved.

    // When
    await api.whenTheProgressIsLoaded('hexa-merge');

    // Then
    api.thenNothingIsLoaded();
  });

  it('should_load_the_same_progress_when_a_variant_with_levels_is_saved', async () => {
    // Given (HU29): nothing saved.

    // When
    await api.whenTheProgressIsSaved('a-fit-progress');

    // Then
    api.thenThePhoneHolds('a-fit-progress');
  });

  it('should_load_the_high_score_when_a_variant_without_levels_is_saved', async () => {
    // Given: nothing saved.

    // When
    await api.whenTheProgressIsSaved('a-lines-high-score');

    // Then
    api.thenThePhoneHolds('a-lines-high-score');
  });

  it('should_keep_each_variant_apart_when_two_variants_are_saved', async () => {
    // Given
    api.givenTheSavedProgress('a-lines-high-score', 'a-fit-progress');

    // When
    await api.whenTheProgressIsSaved('a-sort-progress-without-stars');

    // Then
    api.thenThePhoneHolds(
      'a-lines-high-score',
      'a-fit-progress',
      'a-sort-progress-without-stars',
    );
  });

  it('should_replace_the_previous_progress_when_the_same_variant_is_saved_again', async () => {
    // Given
    api.givenTheSavedProgress('a-fit-progress');

    // When
    await api.whenTheProgressIsSaved('a-later-fit-progress');

    // Then
    api.thenThePhoneHolds('a-later-fit-progress');
  });

  it('should_keep_the_progress_when_the_database_is_opened_again', async () => {
    // Given (RF-20)
    api
      .givenTheSavedProgress('a-fit-progress')
      .givenTheAppIsClosedAndOpenedAgain();

    // When
    await api.whenTheProgressIsLoaded('hexa-fit');

    // Then
    api.thenTheLoadedProgressIs('a-fit-progress');
  });

  it('should_read_high_score_and_levels_in_one_transaction_when_loading_progress', async () => {
    // Given
    api.givenTheSavedProgress('a-fit-progress');

    // When: another progress save arrives right after the progress header read.
    await api.whenProgressIsLoadedWhileSaving(
      'hexa-fit',
      'a-later-fit-progress',
    );

    // Then: the read returns the consistent old snapshot, and the new save persists after it.
    api
      .thenTheLoadedProgressIs('a-fit-progress')
      .thenThePhoneHolds('a-later-fit-progress');
  });

  it('should_keep_the_previous_progress_when_a_save_fails_halfway', async () => {
    // Given
    api
      .givenTheSavedProgress('a-fit-progress')
      .givenTheDiskFailsHalfwayThroughASave();

    // When
    await api.whenTheProgressIsSaved('a-later-fit-progress');

    // Then
    api.thenItFailsNaming('disk full').thenThePhoneHolds('a-fit-progress');
  });

  it('should_fail_when_a_stored_row_is_corrupt', async () => {
    // Given
    api.givenTheSavedProgress('a-fit-progress').givenAStoredRowIsCorrupt();

    // When
    await api.whenTheProgressIsLoaded('hexa-fit');

    // Then
    api.thenItFailsNaming('completed');
  });

  it('should_refuse_progress_with_decimals_when_it_is_saved', async () => {
    // Given
    api.givenTheSavedProgress('a-fit-progress');

    // When
    await api.whenTheProgressIsSaved('a-fit-progress-with-half-a-star');

    // Then: refused, and the saved progress still reads.
    api.thenItFailsNaming('stars').thenThePhoneHolds('a-fit-progress');
  });

  it('should_store_null_stars_when_a_completed_level_has_none', async () => {
    // Given: Hexa Sort has no stars; the domain writes them as 0.

    // When
    await api.whenTheProgressIsSaved('a-sort-progress-without-stars');

    // Then: NULL in storage, 0 again in the domain.
    api
      .thenTheSortLevelIsStoredWithoutStars()
      .thenThePhoneHolds('a-sort-progress-without-stars');
  });

  it('should_delete_every_saved_variant_when_the_account_logs_out', async () => {
    // Given (RN-42)
    api.givenTheSavedProgress('a-fit-progress', 'a-lines-high-score');

    // When
    await api.whenThePlayerLogsOut();

    // Then: the level rows go too, not only the variants.
    api.thenThePhoneHoldsNoProgress().thenNoLevelRowIsLeft();
  });

  it('should_count_nothing_unsent_when_progress_is_saved', async () => {
    // Given (RN-42): what waits for the server is its sync entry.
    api.givenTheSavedProgress('a-fit-progress', 'a-lines-high-score');

    // When
    await api.whenTheUnsentProgressIsCounted();

    // Then
    api.thenNothingIsUnsent();
  });
});
