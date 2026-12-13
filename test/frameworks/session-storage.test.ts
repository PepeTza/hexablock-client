import { SessionStorageTestAPI } from '@test/builders/session-storage/session-storage-test-api';

describe('createSessionStorage', () => {
  let api: SessionStorageTestAPI;

  beforeEach(() => {
    api = new SessionStorageTestAPI();
  });

  afterEach(() => {
    api.cleanUp();
  });

  it('should_queue_scores_keep_settings_and_clear_account_data_on_logout_when_database_cannot_open_on_web', async () => {
    // Given
    api.givenTheBrowserCannotOpenOpfs().givenThePlayerIsLoggedIn();

    // When
    await api.whenScoresSyncsSettingsAndLogoutRunInSessionOnlyMode();

    // Then
    await api.thenOutboxesKeepItemsUntilLogoutClearsAccountData();
  });

  it('should_keep_progress_levels_and_seeds_for_the_session_and_report_session_only_when_opfs_fails', async () => {
    // Given
    api.givenTheBrowserReportsUnsupportedVfs();

    // When
    await api.whenProgressLevelsAndSeedsAreStored();

    // Then
    api.thenTheSessionProgressSortedLevelsAndSeedsAreKept();
  });

  it('should_retry_opening_and_propagate_error_when_failure_is_not_a_recognized_storage_backend_error', async () => {
    // Given
    api.givenTheFirstOpenFailsWithDatabaseError();

    // When
    await api.whenReadingLevelsTwiceAfterFirstFailure();

    // Then
    api.thenTheFailurePropagatedAndTheRetrySucceeded();
  });

  it('should_propagate_opfs_error_without_session_only_fallback_when_not_running_on_web', async () => {
    // Given
    api.givenRunningOutsideWeb().givenTheBrowserCannotOpenOpfs();

    // When
    await api.whenOpeningOutsideWeb();

    // Then
    api.thenTheErrorPropagatedWithoutSessionFallback();
  });

  it('should_use_persisted_sqlite_stores_and_keep_session_only_false_when_database_opens', async () => {
    // Given: the SQLite database opens normally.

    // When
    await api.whenAllStoresPersistToRealDatabase();

    // Then
    api.thenTheRealDatabasePersistedEveryStore();
  });
});
