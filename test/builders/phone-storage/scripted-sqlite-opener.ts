import type { SqliteConnection } from '@frameworks/storage/expo-sqlite-database';

/**
 * Fake: how the phone's database file opens. It counts the openings, can
 * fail the first one, and answers the connection afterwards.
 */
export class ScriptedSqliteOpener {
  private count = 0;
  private firstFailure: Error | null = null;

  constructor(private readonly connection: SqliteConnection) {}

  failTheFirstOpenWith(error: Error): void {
    this.firstFailure = error;
  }

  readonly open = (): Promise<SqliteConnection> => {
    this.count += 1;
    if (this.count === 1 && this.firstFailure !== null) {
      return Promise.reject(this.firstFailure);
    }
    return Promise.resolve(this.connection);
  };

  timesOpened(): number {
    return this.count;
  }
}
