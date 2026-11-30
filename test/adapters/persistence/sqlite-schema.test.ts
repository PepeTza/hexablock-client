import { SqlitePendingScoreStore } from '@adapters/persistence/sqlite-pending-score-store';
import { SqliteProgressRepository } from '@adapters/persistence/sqlite-progress-repository';
import { MIGRATIONS, SqliteSchema } from '@adapters/persistence/sqlite-schema';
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
    expect(await db.all('PRAGMA user_version')).toEqual([
      { user_version: MIGRATIONS.length },
    ]);
  });

  it('should_fail_when_the_database_is_newer_than_the_app', async () => {
    // Arrange: a newer app already moved the file past this app's version.
    const { db } = anInMemorySchema();
    await db.run(`PRAGMA user_version = ${MIGRATIONS.length + 1}`);
    const store = new SqlitePendingScoreStore(new SqliteSchema(db));

    // Act
    const listing = store.list();

    // Assert
    await expect(listing).rejects.toThrow('newer than this app');
  });

  it('should_keep_old_progress_when_a_version_1_database_is_migrated', async () => {
    // Arrange: a phone that still has the version 1 file, with a Fit level
    // (3 stars) and a Sort level (0, its way to say "no stars").
    const { db } = anInMemorySchema();
    await new SqliteSchema(db, MIGRATIONS.slice(0, 1)).open();
    await db.run(
      "INSERT INTO progress VALUES ('hexa-fit', 0), ('hexa-sort', 0)",
    );
    await db.run(
      `INSERT INTO level_progress VALUES
         ('hexa-fit', 'fit-01', 1, 940, 3), ('hexa-sort', 'sort-01', 1, 300, 0)`,
    );

    // Act: the new app opens it.
    const progress = new SqliteProgressRepository(new SqliteSchema(db));
    const fit = await progress.findByGame('hexa-fit');
    const sort = await progress.findByGame('hexa-sort');

    // Assert
    expect(fit?.levels).toEqual({
      'fit-01': { completed: true, bestScore: 940, stars: 3 },
    });
    expect(sort?.levels).toEqual({
      'sort-01': { completed: true, bestScore: 300, stars: 0 },
    });
    expect(
      await db.all('SELECT stars FROM level_progress ORDER BY level_id'),
    ).toEqual([{ stars: 3 }, { stars: null }]);
  });
});
