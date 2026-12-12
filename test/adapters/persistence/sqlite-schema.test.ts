import { SqliteSchemaTestAPI } from '@test/builders/local-database/schema-test-api';

describe('SqliteSchema', () => {
  let api: SqliteSchemaTestAPI;

  beforeEach(() => {
    api = new SqliteSchemaTestAPI();
  });

  it('should_create_the_tables_once_when_two_stores_share_the_database', async () => {
    // Given (D-06): a new phone. The tables are created without IF NOT
    // EXISTS, so a second run of the migration would fail.

    // When
    await api.whenTwoStoresStartAtOnceAndTheAppOpensAgain();

    // Then
    api
      .thenTheOutboxHoldsTheQueuedScore()
      .thenTheDatabaseIsAtTheLatestVersion();
  });

  it('should_fail_when_the_database_is_newer_than_the_app', async () => {
    // Given
    api.givenADatabaseNewerThanTheApp();

    // When
    await api.whenTheAppOpensTheDatabase();

    // Then
    api.thenItFailsNaming('newer than this app');
  });

  it('should_keep_old_progress_when_a_version_1_database_is_migrated', async () => {
    // Given
    api.givenAVersion1DatabaseWithAFitAndASortLevel();

    // When: the new app opens it.
    await api.whenTheAppReadsTheProgress();

    // Then
    api.thenTheOldLevelsReadAsBefore().thenTheSortLevelIsStoredWithoutStars();
  });

  it('should_migrate_on_the_next_open_when_a_migration_failed', async () => {
    // Given: a failed run is forgotten, not kept as the answer.
    api.givenTheFirstMigrationFails();

    // When
    await api.whenTheAppOpensTheDatabaseTwice();

    // Then
    api
      .thenItFailsNaming('disk full')
      .thenTheOutboxIsEmpty()
      .thenTheDatabaseIsAtTheLatestVersion();
  });
});
