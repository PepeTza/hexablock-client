import { RefreshContentTestAPI } from '@test/builders/content-refresh/refresh-content-test-api';

describe('RefreshContentUseCase', () => {
  let api: RefreshContentTestAPI;

  beforeEach(() => {
    api = new RefreshContentTestAPI();
  });

  it('should_request_only_the_levels_after_the_last_stored_one_when_refreshing', async () => {
    // Given (CU-15 step 2)
    api.givenTheStoredLevels(1, 2);

    // When
    await api.whenTheContentIsRefreshed();

    // Then
    api.thenItAsksForTheLevelsAfter(2);
  });

  it('should_store_the_new_levels_after_the_stored_ones_when_they_are_valid', async () => {
    // Given (RN-38)
    api.givenTheStoredLevels(1).givenThePublishedLevels(1, 2, 3);

    // When
    await api.whenTheContentIsRefreshed();

    // Then
    api
      .thenThePhoneHasTheLevels('sort-1', 'sort-2', 'sort-3')
      .thenTheReportSays({ levelsStored: 2, seriesStopped: 0 });
  });

  it('should_store_only_the_levels_before_an_invalid_one_when_a_level_fails_validation', async () => {
    // Given (CU-15 A2)
    api.givenThePublishedLevels(1, 2, 3).givenTheValidatorRefusesTheLevel(2);

    // When
    await api.whenTheContentIsRefreshed();

    // Then
    api
      .thenThePhoneHasTheLevels('sort-1')
      .thenTheReportSays({ seriesStopped: 1 })
      .thenOneWarningIsLogged();
  });

  it('should_stop_the_series_when_a_downloaded_level_is_malformed', async () => {
    // Given
    api.givenThePublishedLevels(1, 2, 3).givenThePublishedLevelIsMalformed(2);

    // When
    await api.whenTheContentIsRefreshed();

    // Then
    api.thenThePhoneHasTheLevels('sort-1');
  });

  it('should_stop_the_series_when_a_level_does_not_follow_the_last_order', async () => {
    // Given: the second copy of level 3 is out of order.
    api.givenThePublishedLevels(3, 4).givenTheServerRepeatsTheLevel(3);

    // When
    await api.whenTheContentIsRefreshed();

    // Then
    api.thenThePhoneHasTheLevels('sort-3');
  });

  it('should_stop_the_series_and_log_a_conflict_when_a_downloaded_level_reuses_a_stored_id_at_a_higher_order', async () => {
    // Given (RN-37): level 1 is already stored; the server publishes level 1's id at order 2.
    api
      .givenTheStoredLevels(1)
      .givenTheServerPublishesALevelReusingStoredId(1, 2)
      .givenThePublishedLevels(3);

    // When
    await api.whenTheContentIsRefreshed();

    // Then
    api
      .thenThePhoneHasTheLevels('sort-1')
      .thenTheReportSays({ levelsStored: 0, seriesStopped: 1 })
      .thenOneWarningIsLogged()
      .thenTheStopReasonMentionsDuplicateIdAt(1, 2);
    await api.thenTheStoredLevelKeepsOrder(1, 1);
  });

  it('should_stop_the_series_and_log_a_conflict_when_a_downloaded_level_conflicts_with_a_stored_order', async () => {
    // Given (RN-37): levels 1 and 2 are stored; the server sends a different id at order 2.
    api
      .givenTheStoredLevels(1, 2)
      .givenTheServerSendsAConflictingLevelAtStoredOrder(2)
      .givenThePublishedLevels(3);

    // When
    await api.whenTheContentIsRefreshed();

    // Then
    api
      .thenThePhoneHasTheLevels('sort-1', 'sort-2')
      .thenTheReportSays({ levelsStored: 0, seriesStopped: 1 })
      .thenOneWarningIsLogged()
      .thenTheStopReasonMentionsConflictingOrder(2);
  });

  it('should_stop_the_series_when_a_downloaded_level_belongs_to_another_variant', async () => {
    // Given
    api
      .givenThePublishedLevels(1, 2, 3)
      .givenThePublishedLevelBelongsTo(2, 'hexa-fit');

    // When
    await api.whenTheContentIsRefreshed();

    // Then
    api
      .thenThePhoneHasTheLevels('sort-1')
      .thenTheReportSays({ seriesStopped: 1 });
  });

  it('should_store_no_level_when_the_variant_has_no_validator', async () => {
    // Given
    api.givenThePublishedLevels(1).givenTheVariantHasNoValidator();

    // When
    await api.whenTheContentIsRefreshed();

    // Then
    api.thenThePhoneHasTheLevels();
  });

  it('should_keep_the_stored_content_when_the_server_cannot_be_reached', async () => {
    // Given (CU-15 A1)
    api.givenTheStoredLevels(1).givenTheServerCannotBeReached();

    // When
    await api.whenTheContentIsRefreshed();

    // Then
    api
      .thenThePhoneHasTheLevels('sort-1')
      .thenOnlyTheseVariantsHaveASeedConfig()
      .thenNothingIsAnnounced()
      .thenTheReportSays({ unreachable: 2 });
  });

  it('should_replace_the_stored_seed_configuration_when_it_is_downloaded', async () => {
    // Given (CU-15 A3)
    api.givenTheServerFixesTheSeed(42);

    // When
    await api.whenTheContentIsRefreshed();

    // Then
    api
      .thenThePhoneUsesTheFixedSeed(42)
      .thenTheReportSays({ seedConfigsReplaced: 1 });
  });

  it('should_ask_only_for_what_each_variant_uses_when_refreshing_several_variants', async () => {
    // Given
    api
      .givenAVariantWithOnlyASeed('hexa-lines')
      .givenAVariantWithOnlyLevels('hexa-fit');

    // When
    await api.whenTheContentIsRefreshed();

    // Then
    api
      .thenItAsksForTheLevelsOfOnly('hexa-fit')
      .thenOnlyTheseVariantsHaveASeedConfig('hexa-lines');
  });

  it('should_announce_the_refreshed_variants_when_new_content_is_stored', async () => {
    // Given (CU-15 step 6)
    api.givenThePublishedLevels(1);

    // When
    await api.whenTheContentIsRefreshed();

    // Then
    api.thenTheRefreshIsAnnouncedFor('hexa-sort');
  });

  it('should_announce_nothing_when_the_downloaded_seed_configuration_did_not_change', async () => {
    // Given
    api
      .givenTheServerSendsARandomSeed()
      .givenThePhoneAlreadyHasThatSeedConfig();

    // When
    await api.whenTheContentIsRefreshed();

    // Then
    api.thenNothingIsAnnounced().thenTheReportSays({ seedConfigsReplaced: 0 });
  });

  it('should_cache_the_board_radius_when_the_server_answers', async () => {
    // Given (#348): only Hexa Merge has a board config.
    api
      .givenAVariantWithOnlyASeed('hexa-lines')
      .givenAVariantWithABoardConfig('hexa-merge')
      .givenTheServerSendsTheBoardRadius(4);

    // When
    await api.whenTheContentIsRefreshed();

    // Then
    api
      .thenItAsksForTheBoardConfigOfOnly('hexa-merge')
      .thenTheRefreshIsAnnouncedFor('hexa-merge')
      .thenTheReportSays({ boardConfigsReplaced: 1 });
    await api.thenThePhoneCachesTheBoardRadius('hexa-merge', 4);
  });

  it('should_keep_the_cached_radius_when_the_server_is_unreachable', async () => {
    // Given (CU-15 A1)
    api
      .givenAVariantWithABoardConfig('hexa-merge')
      .givenThePhoneCachedTheBoardRadius('hexa-merge', 3)
      .givenTheServerCannotBeReached();

    // When
    await api.whenTheContentIsRefreshed();

    // Then
    api.thenTheReportSays({ boardConfigsReplaced: 0, unreachable: 1 });
    await api.thenThePhoneCachesTheBoardRadius('hexa-merge', 3);
  });
});
