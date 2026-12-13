import type {
  ISqlDatabase,
  SqlRow,
  SqlValue,
} from '@adapters/persistence/sql-database';
import { openDatabaseAsync, type SQLiteBindValue } from 'expo-sqlite';

/** The phone's database file (D-06). */
export const DATABASE_NAME = 'hexablock.db';

/** The part of an `expo-sqlite` database this adapter uses, injectable in tests. */
export interface SqliteConnection {
  runAsync(sql: string, params: SQLiteBindValue[]): Promise<unknown>;
  getAllAsync(sql: string, params: SQLiteBindValue[]): Promise<SqlRow[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

/**
 * `ISqlDatabase` on `expo-sqlite`, the phone's SQLite (D-06). The file is
 * opened on the first query, not when the services are created, so building
 * the app's services never touches the native module. It is opened with
 * `openDatabaseAsync`: on the web the synchronous API fails until SQLite's web
 * worker has loaded (#230).
 *
 * Statements run one at a time, in the order they were asked for: `expo-sqlite`
 * does not keep other queries out of an open transaction, so a write arriving
 * in the middle of a `save` could land inside it. Source: Expo, "SQLite"
 * (`withTransactionAsync`): https://docs.expo.dev/versions/latest/sdk/sqlite/
 */
export class ExpoSqliteDatabase implements ISqlDatabase {
  private connection: Promise<SqliteConnection> | undefined;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly open: () => Promise<SqliteConnection> = () =>
      openDatabaseAsync(DATABASE_NAME),
  ) {}

  run(sql: string, params: readonly SqlValue[] = []): Promise<void> {
    return this.inTurn((db) => runOn(db, sql, params));
  }

  all(
    sql: string,
    params: readonly SqlValue[] = [],
  ): Promise<readonly SqlRow[]> {
    return this.inTurn((db) => allOn(db, sql, params));
  }

  /** The whole transaction takes one turn, so nothing else runs inside it. */
  async transaction<T>(work: (tx: ISqlDatabase) => Promise<T>): Promise<T> {
    let outcome: { readonly value: T } | undefined;
    await this.inTurn((db) =>
      db.withTransactionAsync(async () => {
        outcome = { value: await work(new InTransaction(db)) };
      }),
    );
    if (outcome === undefined) {
      throw new Error('Transaction did not finish');
    }
    return outcome.value;
  }

  private inTurn<T>(task: (db: SqliteConnection) => Promise<T>): Promise<T> {
    const result = this.queue.then(async () => task(await this.database()));
    // A failed statement must not block the ones after it.
    this.queue = result.catch(() => undefined);
    return result;
  }

  private database(): Promise<SqliteConnection> {
    if (this.connection === undefined) {
      const opening = this.open();
      this.connection = opening;
      // A failed open is not kept: the next statement tries again.
      opening.catch(() => {
        if (this.connection === opening) this.connection = undefined;
      });
    }
    return this.connection;
  }
}

/**
 * The statements of a running transaction: they run straight away, because
 * the transaction already holds the turn.
 */
class InTransaction implements ISqlDatabase {
  constructor(private readonly db: SqliteConnection) {}

  run(sql: string, params: readonly SqlValue[] = []): Promise<void> {
    return runOn(this.db, sql, params);
  }

  all(
    sql: string,
    params: readonly SqlValue[] = [],
  ): Promise<readonly SqlRow[]> {
    return allOn(this.db, sql, params);
  }

  transaction<T>(work: (tx: ISqlDatabase) => Promise<T>): Promise<T> {
    // Already inside one: SQLite has no nested transactions.
    return work(this);
  }
}

async function runOn(
  db: SqliteConnection,
  sql: string,
  params: readonly SqlValue[],
): Promise<void> {
  await db.runAsync(sql, [...params]);
}

function allOn(
  db: SqliteConnection,
  sql: string,
  params: readonly SqlValue[],
): Promise<readonly SqlRow[]> {
  return db.getAllAsync(sql, [...params]);
}
