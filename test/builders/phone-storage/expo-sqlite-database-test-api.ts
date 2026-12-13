import {
  ExpoSqliteDatabase,
  type SqliteConnection,
} from '@frameworks/storage/expo-sqlite-database';

import {
  BEGIN,
  COMMIT,
  RecordingSqliteConnection,
  ROLLBACK,
} from './recording-sqlite-connection';
import { ScriptedSqliteOpener } from './scripted-sqlite-opener';

const SAVE_PROGRESS = 'UPDATE progress SET high_score = ?';
const SAVE_LEVEL = 'INSERT INTO level_progress';
const QUEUE_SCORE = 'INSERT INTO pending_scores';
const READ_PROGRESS = 'SELECT * FROM progress';
const READ_VERSION = 'PRAGMA user_version';
const READ_HIGH_SCORE = 'SELECT high_score FROM progress';
const READ_LEVELS = 'SELECT level_id FROM level_progress';
const VALUES = [42, 'hexa-fit', null];

/** A promise that is settled from outside, to hold a transaction open. */
function aGate(): { readonly opened: Promise<void>; open(): void } {
  let open = (): void => undefined;
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { opened, open };
}

/**
 * Testing API: the phone's SQLite adapter (D-06, #230, #332). `given`
 * records the failures to script; `when` wires the database over the fake
 * connection and runs statements; `then` checks what reached the connection
 * and what the callers saw.
 */
export class ExpoSqliteDatabaseTestAPI {
  private readonly connection = new RecordingSqliteConnection();
  private readonly opener = new ScriptedSqliteOpener(this.connection);
  private database: ExpoSqliteDatabase | null = null;
  private readonly lockedError = new Error('database is locked');
  private readonly openError = new Error('worker not ready');
  private readonly saveError = new Error('save failed');

  private statementFails = false;
  private firstOpenFails = false;
  private rowsAnswered = false;

  private failure: unknown = null;
  private result: unknown = null;
  private rows: readonly unknown[] = [];

  // GIVEN
  givenTheFirstOpenFails(): this {
    this.firstOpenFails = true;
    return this;
  }

  givenAStatementFails(): this {
    this.statementFails = true;
    return this;
  }

  givenTheDatabaseHoldsRows(): this {
    this.rowsAnswered = true;
    return this;
  }

  // WHEN
  whenTheDatabaseIsCreated(): this {
    this.create();
    return this;
  }

  async whenSeveralStatementsRun(): Promise<this> {
    const database = this.create();
    await database.all(READ_VERSION);
    await database.all(READ_VERSION);
    return this;
  }

  async whenAStatementFailsAndAnotherFollows(): Promise<this> {
    const database = this.create();
    const failed = database.run(SAVE_PROGRESS);
    const next = database.all(READ_PROGRESS);
    this.failure = await failed.then(
      () => null,
      (error: unknown) => error,
    );
    this.rows = await next;
    return this;
  }

  async whenAStatementRunsAfterTheFirstOpenFailed(): Promise<this> {
    const database = this.create();
    this.failure = await database.all(READ_VERSION).then(
      () => null,
      (error: unknown) => error,
    );
    this.rows = await database.all(READ_PROGRESS);
    return this;
  }

  async whenAWriteArrivesWhileASaveIsOpen(): Promise<this> {
    const database = this.create();
    const saveIsOpen = aGate();
    const finishSave = aGate();
    const saving = database.transaction(async (tx) => {
      await tx.run(SAVE_PROGRESS);
      saveIsOpen.open();
      await finishSave.opened;
      await tx.run(SAVE_LEVEL);
    });
    await saveIsOpen.opened;
    const queuing = database.run(QUEUE_SCORE);
    finishSave.open();
    await Promise.all([saving, queuing]);
    return this;
  }

  async whenAWriteArrivesWhileAReadIsOpen(): Promise<this> {
    const database = this.create();
    const readIsOpen = aGate();
    const finishRead = aGate();
    const reading = database.transaction(async (tx) => {
      await tx.all(READ_HIGH_SCORE);
      readIsOpen.open();
      await finishRead.opened;
      await tx.all(READ_LEVELS);
      return { highScore: 42 };
    });
    await readIsOpen.opened;
    const writing = database.run(SAVE_PROGRESS);
    finishRead.open();
    const [result] = await Promise.all([reading, writing]);
    this.result = result;
    return this;
  }

  async whenATransactionFailsAndAStatementFollows(): Promise<this> {
    const database = this.create();
    const failed = database.transaction(async (tx) => {
      await tx.run(SAVE_PROGRESS);
      throw this.saveError;
    });
    const next = database.all(READ_PROGRESS);
    this.failure = await failed.then(
      () => null,
      (error: unknown) => error,
    );
    this.rows = await next;
    return this;
  }

  async whenATransactionOpensAnotherOne(): Promise<this> {
    const database = this.create();
    this.result = await database.transaction((tx) =>
      tx.transaction(async (inner) => {
        await inner.run(SAVE_PROGRESS);
        return 'saved';
      }),
    );
    return this;
  }

  async whenAStatementRunsWithValues(): Promise<this> {
    await this.create().run(SAVE_PROGRESS, VALUES);
    return this;
  }

  // THEN
  thenTheFileWasNotOpenedYet(): this {
    this.ensureCreated();
    expect(this.opener.timesOpened()).toBe(0);
    return this;
  }

  thenTheFileWasOpenedOnce(): this {
    this.ensureCreated();
    expect(this.opener.timesOpened()).toBe(1);
    return this;
  }

  thenTheFileWasOpenedAgain(): this {
    this.ensureCreated();
    expect(this.opener.timesOpened()).toBe(2);
    return this;
  }

  thenTheFirstOpenFailureReachesTheCaller(): this {
    this.ensureCreated();
    expect(this.failure).toBe(this.openError);
    return this;
  }

  thenTheNextStatementRan(): this {
    this.ensureCreated();
    expect(this.connection.log()).toEqual([READ_PROGRESS]);
    return this;
  }

  thenTheRowsAreReturned(): this {
    this.ensureCreated();
    expect(this.rows).toEqual(this.answeredRows());
    return this;
  }

  thenTheWriteRanAfterTheTransaction(): this {
    this.ensureCreated();
    expect(this.connection.log()).toEqual([
      BEGIN,
      SAVE_PROGRESS,
      SAVE_LEVEL,
      COMMIT,
      QUEUE_SCORE,
    ]);
    return this;
  }

  thenTheReadKeptItsTurnAndReturnedItsResult(): this {
    this.ensureCreated();
    expect(this.result).toEqual({ highScore: 42 });
    expect(this.connection.log()).toEqual([
      BEGIN,
      READ_HIGH_SCORE,
      READ_LEVELS,
      COMMIT,
      SAVE_PROGRESS,
    ]);
    return this;
  }

  thenTheStatementFailureReachesTheCaller(): this {
    this.ensureCreated();
    expect(this.failure).toBe(this.lockedError);
    return this;
  }

  thenTheTransactionFailureReachesTheCaller(): this {
    this.ensureCreated();
    expect(this.failure).toBe(this.saveError);
    expect(this.connection.log()).toEqual([
      BEGIN,
      SAVE_PROGRESS,
      ROLLBACK,
      READ_PROGRESS,
    ]);
    return this;
  }

  thenTheInnerTransactionJoinedTheOpenOne(): this {
    this.ensureCreated();
    expect(this.result).toBe('saved');
    expect(this.connection.log()).toEqual([BEGIN, SAVE_PROGRESS, COMMIT]);
    return this;
  }

  thenTheValuesReachedTheDatabase(): this {
    this.ensureCreated();
    expect(this.connection.statements()).toEqual([
      { sql: SAVE_PROGRESS, params: VALUES },
    ]);
    return this;
  }

  private answeredRows(): readonly unknown[] {
    return this.rowsAnswered ? [{ high_score: 42 }] : [];
  }

  private create(): ExpoSqliteDatabase {
    if (this.rowsAnswered) this.connection.answering([{ high_score: 42 }]);
    if (this.statementFails) {
      this.connection.failNextStatementWith(this.lockedError);
    }
    if (this.firstOpenFails) this.opener.failTheFirstOpenWith(this.openError);
    const open: () => Promise<SqliteConnection> = this.opener.open;
    this.database = new ExpoSqliteDatabase(open);
    return this.database;
  }

  private ensureCreated(): void {
    if (this.database === null) {
      throw new Error('ExpoSqliteDatabaseTestAPI: call a when... method first');
    }
  }
}
