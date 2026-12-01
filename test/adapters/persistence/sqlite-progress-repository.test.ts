import type {
  ISqlDatabase,
  SqlRow,
  SqlValue,
} from '@adapters/persistence/sql-database';
import { SqliteProgressRepository } from '@adapters/persistence/sqlite-progress-repository';
import { SqliteSchema } from '@adapters/persistence/sqlite-schema';
import {
  anInMemorySchema,
  aTemporaryDatabaseFile,
  NodeSqliteDatabase,
} from '@test/builders/node-sqlite-database';
import { aFitProgress } from '@test/builders/progress-test-builder';

/** Fails the statements that start with `failing`, inside transactions too. */
class FailingDatabase implements ISqlDatabase {
  constructor(
    private readonly inner: ISqlDatabase,
    private readonly failing: string,
  ) {}

  run(sql: string, params?: readonly SqlValue[]): Promise<void> {
    if (sql.trim().startsWith(this.failing)) {
      return Promise.reject(new Error('disk full'));
    }
    return this.inner.run(sql, params);
  }

  all(sql: string, params?: readonly SqlValue[]): Promise<readonly SqlRow[]> {
    return this.inner.all(sql, params);
  }

  transaction(work: (tx: ISqlDatabase) => Promise<void>): Promise<void> {
    return this.inner.transaction((tx) =>
      work(new FailingDatabase(tx, this.failing)),
    );
  }
}

describe('SqliteProgressRepository', () => {
  it('should_return_null_when_the_variant_was_never_saved', async () => {
    // Arrange
    const repository = new SqliteProgressRepository(anInMemorySchema().schema);

    // Act
    const loaded = await repository.findByGame('hexa-merge');

    // Assert
    expect(loaded).toBeNull();
  });

  it('should_load_the_same_progress_when_a_variant_with_levels_is_saved', async () => {
    // Arrange
    const repository = new SqliteProgressRepository(anInMemorySchema().schema);
    const progress = aFitProgress();

    // Act
    await repository.save(progress);
    const loaded = await repository.findByGame('hexa-fit');

    // Assert
    expect(loaded).toEqual(progress);
  });

  it('should_load_the_high_score_when_a_variant_without_levels_is_saved', async () => {
    // Arrange
    const repository = new SqliteProgressRepository(anInMemorySchema().schema);
    const progress = { gameId: 'hexa-lines', highScore: 1540, levels: {} };

    // Act
    await repository.save(progress);
    const loaded = await repository.findByGame('hexa-lines');

    // Assert
    expect(loaded).toEqual(progress);
  });

  it('should_keep_each_variant_apart_when_two_variants_are_saved', async () => {
    // Arrange
    const repository = new SqliteProgressRepository(anInMemorySchema().schema);
    const lines = { gameId: 'hexa-lines', highScore: 1540, levels: {} };
    const sort = aFitProgress({
      gameId: 'hexa-sort',
      levels: { 'sort-01': { completed: true, bestScore: 300, stars: 1 } },
    });

    // Act
    await repository.save(lines);
    await repository.save(aFitProgress());
    await repository.save(sort);

    // Assert
    expect(await repository.findByGame('hexa-lines')).toEqual(lines);
    expect(await repository.findByGame('hexa-fit')).toEqual(aFitProgress());
    expect(await repository.findByGame('hexa-sort')).toEqual(sort);
  });

  it('should_replace_the_previous_progress_when_the_same_variant_is_saved_again', async () => {
    // Arrange
    const repository = new SqliteProgressRepository(anInMemorySchema().schema);
    await repository.save(aFitProgress());
    const next = aFitProgress({
      highScore: 10,
      levels: { 'fit-02': { completed: true, bestScore: 780, stars: 2 } },
    });

    // Act
    await repository.save(next);
    const loaded = await repository.findByGame('hexa-fit');

    // Assert
    expect(loaded).toEqual(next);
  });

  it('should_keep_the_progress_when_the_database_is_opened_again', async () => {
    // Arrange
    const file = aTemporaryDatabaseFile();
    try {
      const before = new NodeSqliteDatabase(file.path);
      await new SqliteProgressRepository(new SqliteSchema(before)).save(
        aFitProgress(),
      );
      before.close();

      // Act
      const after = new NodeSqliteDatabase(file.path);
      const loaded = await new SqliteProgressRepository(
        new SqliteSchema(after),
      ).findByGame('hexa-fit');
      after.close();

      // Assert
      expect(loaded).toEqual(aFitProgress());
    } finally {
      file.cleanUp();
    }
  });

  it('should_keep_the_previous_progress_when_a_save_fails_halfway', async () => {
    // Arrange
    const { db } = anInMemorySchema();
    await new SqliteProgressRepository(new SqliteSchema(db)).save(
      aFitProgress(),
    );
    const failing = new SqliteProgressRepository(
      new SqliteSchema(new FailingDatabase(db, 'INSERT INTO level_progress')),
    );

    // Act
    const saving = failing.save(aFitProgress({ highScore: 99 }));

    // Assert
    await expect(saving).rejects.toThrow('disk full');
    const loaded = await new SqliteProgressRepository(
      new SqliteSchema(db),
    ).findByGame('hexa-fit');
    expect(loaded).toEqual(aFitProgress());
  });

  it('should_fail_when_a_stored_row_is_corrupt', async () => {
    // Arrange
    const { db, schema } = anInMemorySchema();
    const repository = new SqliteProgressRepository(schema);
    await repository.save(aFitProgress());
    await db.run(
      "UPDATE level_progress SET completed = 'yes' WHERE level_id = 'fit-01'",
    );

    // Act
    const loading = repository.findByGame('hexa-fit');

    // Assert
    await expect(loading).rejects.toThrow('completed');
  });

  it('should_refuse_progress_with_decimals_when_it_is_saved', async () => {
    // Arrange
    const repository = new SqliteProgressRepository(anInMemorySchema().schema);
    await repository.save(aFitProgress());

    // Act
    const saving = repository.save(
      aFitProgress({
        levels: { 'fit-01': { completed: true, bestScore: 940, stars: 2.5 } },
      }),
    );

    // Assert: refused, and the saved progress still reads.
    await expect(saving).rejects.toThrow('stars');
    expect(await repository.findByGame('hexa-fit')).toEqual(aFitProgress());
  });

  it('should_store_null_stars_when_a_completed_level_has_none', async () => {
    // Arrange: Hexa Sort has no stars; the domain writes them as 0.
    const { db, schema } = anInMemorySchema();
    const repository = new SqliteProgressRepository(schema);
    const sort = aFitProgress({
      gameId: 'hexa-sort',
      levels: { 'sort-01': { completed: true, bestScore: 300, stars: 0 } },
    });

    // Act
    await repository.save(sort);

    // Assert: NULL in storage, 0 again in the domain.
    expect(
      await db.all('SELECT stars FROM level_progress WHERE level_id = ?', [
        'sort-01',
      ]),
    ).toEqual([{ stars: null }]);
    expect(await repository.findByGame('hexa-sort')).toEqual(sort);
  });

  it('should_delete_every_saved_variant_when_the_account_logs_out', async () => {
    // Arrange
    const repository = new SqliteProgressRepository(anInMemorySchema().schema);
    await repository.save(aFitProgress());
    await repository.save({
      gameId: 'hexa-lines',
      highScore: 1540,
      levels: {},
    });

    // Act
    await repository.erase();

    // Assert
    expect(await repository.findByGame('hexa-fit')).toBeNull();
    expect(await repository.findByGame('hexa-lines')).toBeNull();
    expect(await repository.countUnsent()).toBe(0);
  });
});
