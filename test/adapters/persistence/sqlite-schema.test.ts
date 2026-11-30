import { SqlitePendingScoreStore } from '@adapters/persistence/sqlite-pending-score-store';
import { SqliteProgressRepository } from '@adapters/persistence/sqlite-progress-repository';
import { SqliteSchema } from '@adapters/persistence/sqlite-schema';
import { anInMemorySchema } from '@test/builders/node-sqlite-database';
import { aPendingScore } from '@test/builders/score-test-builder';

describe('SqliteSchema', () => {
  it('should_create_the_tables_once_when_two_stores_share_the_database', async () => {
    // Arrange: the tables are created without IF NOT EXISTS, so a second
    // run of the migration would fail.
    const { db, schema } = anInMemorySchema();
    const progress = new SqliteProgressRepository(schema);
    const pending = new SqlitePendingScoreStore(schema);

    // Act: both stores start at once, then the app opens the file again.
    await Promise.all([
      progress.findByGame('hexa-lines'),
      pending.add(aPendingScore()),
    ]);
    const reopened = new SqlitePendingScoreStore(new SqliteSchema(db));
    const listed = await reopened.list();

    // Assert
    expect(listed).toEqual([aPendingScore()]);
    expect(await db.all('PRAGMA user_version')).toEqual([{ user_version: 1 }]);
  });

  it('should_fail_when_the_database_is_newer_than_the_app', async () => {
    // Arrange: a newer app already moved the file to version 2.
    const { db } = anInMemorySchema();
    await db.run('PRAGMA user_version = 2');
    const store = new SqlitePendingScoreStore(new SqliteSchema(db));

    // Act
    const listing = store.list();

    // Assert
    await expect(listing).rejects.toThrow('newer than this app');
  });
});
