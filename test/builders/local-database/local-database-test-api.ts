import { SqliteSchema } from '@adapters/persistence/sqlite-schema';

import {
  aTemporaryDatabaseFile,
  NodeSqliteDatabase,
} from '../fakes/node-sqlite-database';

/** One step of `when` on the store and the real database under it. */
export type DatabaseStep<TStore> = (
  store: TStore,
  db: NodeSqliteDatabase,
) => Promise<void>;

/**
 * Shared part of the SQLite adapter Testing APIs (D-06). `given` only
 * records what the phone already holds and whether the app is closed and
 * opened again. `when` creates a `NodeSqliteDatabase` fake (in memory, or
 * in a temporary file when the app reopens), migrates it, writes what the
 * phone held through the store, runs the action and reads what `then`
 * needs; then it closes the database and removes the file, so `then` only
 * checks values and no test leaves a file behind.
 */
export abstract class LocalDatabaseTestAPI<TStore> {
  private reopened = false;
  private ran = false;
  private failure: unknown;
  private failureExpected = false;

  /** The phone keeps the database file; a new app opens it. */
  givenTheAppIsClosedAndOpenedAgain(): this {
    this.reopened = true;
    return this;
  }

  /**
   * The action was refused, and its error names `text`. Call it before the
   * `then` that check what is still stored: those fail on an error no test
   * expected.
   */
  thenItFailsNaming(text: string): this {
    this.failureExpected = true;
    this.ensureRan();
    expect(this.failure).toBeInstanceOf(Error);
    expect(this.failure).toHaveProperty(
      'message',
      expect.stringContaining(text),
    );
    return this;
  }

  /** The store the adapter under test is, on a migrated schema. */
  protected abstract storeOn(schema: SqliteSchema): TStore;

  /** What the phone held before the test, written through the store. */
  protected abstract holding(
    store: TStore,
    db: NodeSqliteDatabase,
  ): Promise<void>;

  /**
   * Runs `act` on the store and then `read`. An error of `act` is kept for
   * `thenItFailsNaming` (every other `then` fails on it); `read` runs after
   * it, so a refused action can show what is still stored.
   */
  protected async run(
    act: DatabaseStep<TStore>,
    read: DatabaseStep<TStore> = noAction,
  ): Promise<this> {
    const file = this.reopened ? aTemporaryDatabaseFile() : undefined;
    const opened: NodeSqliteDatabase[] = [];
    try {
      let db = new NodeSqliteDatabase(file?.path);
      opened.push(db);
      let store = await this.opened(db);
      await this.holding(store, db);
      if (file !== undefined) {
        db.close();
        opened.pop();
        db = new NodeSqliteDatabase(file.path);
        opened.push(db);
        store = await this.opened(db);
      }
      try {
        await act(store, db);
      } catch (error: unknown) {
        this.failure = error;
      }
      await read(store, db);
    } finally {
      for (const db of opened) db.close();
      file?.cleanUp();
    }
    this.ran = true;
    return this;
  }

  protected ensureRan(): void {
    if (!this.ran) {
      throw new Error(`${this.constructor.name}: call a when… method`);
    }
    if (!this.failureExpected) expect(this.failure).toBeUndefined();
  }

  private async opened(db: NodeSqliteDatabase): Promise<TStore> {
    const schema = new SqliteSchema(db);
    await schema.open();
    return this.storeOn(schema);
  }
}

/** A `when` step that does nothing, such as only reading after a reopen. */
export function noAction(): Promise<void> {
  return Promise.resolve();
}
