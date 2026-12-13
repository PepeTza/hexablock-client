import type { SqlRow } from '@adapters/persistence/sql-database';
import type { SqliteConnection } from '@frameworks/storage/expo-sqlite-database';

export const BEGIN = 'BEGIN';
export const COMMIT = 'COMMIT';
export const ROLLBACK = 'ROLLBACK';

/** A statement that reached the phone's database, with its values. */
export interface ReceivedStatement {
  readonly sql: string;
  readonly params: readonly unknown[];
}

/**
 * Fake: the phone's SQLite connection. It keeps what reached it, in order,
 * statements and transaction marks together; it can answer rows and fail the
 * next statement.
 */
export class RecordingSqliteConnection implements SqliteConnection {
  private readonly entries: string[] = [];
  private readonly received: ReceivedStatement[] = [];
  private rows: SqlRow[] = [];
  private nextFailure: Error | null = null;

  answering(rows: SqlRow[]): void {
    this.rows = rows;
  }

  failNextStatementWith(error: Error): void {
    this.nextFailure = error;
  }

  runAsync(sql: string, params: unknown[] = []): Promise<unknown> {
    return this.statement(sql, params).then(() => undefined);
  }

  getAllAsync(sql: string, params: unknown[] = []): Promise<SqlRow[]> {
    return this.statement(sql, params).then(() => this.rows);
  }

  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    this.entries.push(BEGIN);
    try {
      await task();
    } catch (error) {
      this.entries.push(ROLLBACK);
      throw error;
    }
    this.entries.push(COMMIT);
  }

  /** Statements and transaction marks, in the order they arrived. */
  log(): readonly string[] {
    return this.entries;
  }

  statements(): readonly ReceivedStatement[] {
    return this.received;
  }

  private statement(sql: string, params: unknown[]): Promise<void> {
    if (this.nextFailure !== null) {
      const error = this.nextFailure;
      this.nextFailure = null;
      return Promise.reject(error);
    }
    this.entries.push(sql);
    this.received.push({ sql, params });
    return Promise.resolve();
  }
}
