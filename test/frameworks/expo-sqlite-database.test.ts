import type { SqlRow } from '@adapters/persistence/sql-database';
import {
  ExpoSqliteDatabase,
  type SqliteConnection,
} from '@frameworks/storage/expo-sqlite-database';

/** Records what reaches the phone's database, in order. */
class FakeConnection implements SqliteConnection {
  readonly log: string[] = [];
  failNext = false;

  runAsync(sql: string): Promise<unknown> {
    if (this.failNext) {
      this.failNext = false;
      return Promise.reject(new Error('database is locked'));
    }
    this.log.push(sql);
    return Promise.resolve(undefined);
  }

  getAllAsync(sql: string): Promise<SqlRow[]> {
    this.log.push(sql);
    return Promise.resolve([]);
  }

  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    this.log.push('BEGIN');
    await task();
    this.log.push('COMMIT');
  }
}

describe('ExpoSqliteDatabase', () => {
  it('should_run_a_write_after_the_transaction_when_it_arrives_during_one', async () => {
    // Arrange
    const connection = new FakeConnection();
    const database = new ExpoSqliteDatabase(() => Promise.resolve(connection));
    let saveIsOpen = (): void => undefined;
    let finishSave = (): void => undefined;
    const opened = new Promise<void>((resolve) => {
      saveIsOpen = resolve;
    });
    const released = new Promise<void>((resolve) => {
      finishSave = resolve;
    });
    const saving = database.transaction(async (tx) => {
      await tx.run('UPDATE progress');
      saveIsOpen();
      await released;
      await tx.run('INSERT INTO level_progress');
    });

    // Act: a score is queued while the save is still open.
    await opened;
    const queuing = database.run('INSERT INTO pending_scores');
    finishSave();
    await Promise.all([saving, queuing]);

    // Assert
    expect(connection.log).toEqual([
      'BEGIN',
      'UPDATE progress',
      'INSERT INTO level_progress',
      'COMMIT',
      'INSERT INTO pending_scores',
    ]);
  });

  it('should_run_the_next_statement_when_the_previous_one_failed', async () => {
    // Arrange
    const connection = new FakeConnection();
    const database = new ExpoSqliteDatabase(() => Promise.resolve(connection));
    connection.failNext = true;

    // Act
    const failed = database.run('INSERT INTO progress');
    const next = database.all('SELECT * FROM progress');

    // Assert
    await expect(failed).rejects.toThrow('database is locked');
    await expect(next).resolves.toEqual([]);
    expect(connection.log).toEqual(['SELECT * FROM progress']);
  });

  it('should_open_the_file_only_when_the_first_statement_runs', async () => {
    // Arrange
    const connection = new FakeConnection();
    const open = jest.fn(() => Promise.resolve(connection));
    const database = new ExpoSqliteDatabase(open);
    const openedBefore = open.mock.calls.length;

    // Act
    await database.all('PRAGMA user_version');
    await database.all('PRAGMA user_version');

    // Assert
    expect(openedBefore).toBe(0);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('should_open_the_file_again_when_the_first_open_failed', async () => {
    // Arrange: on the web the first open can fail while SQLite's worker loads.
    const connection = new FakeConnection();
    const open = jest
      .fn<Promise<SqliteConnection>, []>()
      .mockRejectedValueOnce(new Error('worker not ready'))
      .mockResolvedValue(connection);
    const database = new ExpoSqliteDatabase(open);
    await expect(database.all('PRAGMA user_version')).rejects.toThrow(
      'worker not ready',
    );

    // Act
    const rows = await database.all('SELECT * FROM progress');

    // Assert
    expect(rows).toEqual([]);
    expect(open).toHaveBeenCalledTimes(2);
    expect(connection.log).toEqual(['SELECT * FROM progress']);
  });

  it('should_return_the_transaction_result_and_serialize_it_against_writes_when_reading_in_a_transaction', async () => {
    // Arrange
    const connection = new FakeConnection();
    const database = new ExpoSqliteDatabase(() => Promise.resolve(connection));
    let readIsOpen = (): void => undefined;
    let finishRead = (): void => undefined;
    const opened = new Promise<void>((resolve) => {
      readIsOpen = resolve;
    });
    const released = new Promise<void>((resolve) => {
      finishRead = resolve;
    });
    const reading = database.transaction(async (tx) => {
      await tx.all('SELECT high_score FROM progress');
      readIsOpen();
      await released;
      await tx.all('SELECT level_id FROM level_progress');
      return { highScore: 42 };
    });

    // Act: a write arrives while the read transaction is still open.
    await opened;
    const writing = database.run('UPDATE progress');
    finishRead();
    const [result] = await Promise.all([reading, writing]);

    // Assert
    expect(result).toEqual({ highScore: 42 });
    expect(connection.log).toEqual([
      'BEGIN',
      'SELECT high_score FROM progress',
      'SELECT level_id FROM level_progress',
      'COMMIT',
      'UPDATE progress',
    ]);
  });
});
