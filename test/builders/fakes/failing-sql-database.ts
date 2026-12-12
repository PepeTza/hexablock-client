import type {
  ISqlDatabase,
  SqlRow,
  SqlValue,
} from '@adapters/persistence/sql-database';

/** How many statements that start with `failing` were run, across transactions. */
interface Count {
  seen: number;
}

/**
 * Fake: an `ISqlDatabase` whose disk fails once. The `nth` statement that
 * starts with `failing` is refused with "disk full", inside transactions
 * too; every other statement, before or after it, runs on the real database
 * it wraps.
 */
export class FailingSqlDatabase implements ISqlDatabase {
  private constructor(
    private readonly inner: ISqlDatabase,
    private readonly failing: string,
    private readonly nth: number,
    private readonly count: Count,
  ) {}

  static failingOnce(
    inner: ISqlDatabase,
    failing: string,
    nth = 1,
  ): FailingSqlDatabase {
    return new FailingSqlDatabase(inner, failing, nth, { seen: 0 });
  }

  run(sql: string, params?: readonly SqlValue[]): Promise<void> {
    if (sql.trim().startsWith(this.failing)) {
      this.count.seen += 1;
      if (this.count.seen === this.nth) {
        return Promise.reject(new Error('disk full'));
      }
    }
    return this.inner.run(sql, params);
  }

  all(sql: string, params?: readonly SqlValue[]): Promise<readonly SqlRow[]> {
    return this.inner.all(sql, params);
  }

  transaction(work: (tx: ISqlDatabase) => Promise<void>): Promise<void> {
    return this.inner.transaction((tx) =>
      work(new FailingSqlDatabase(tx, this.failing, this.nth, this.count)),
    );
  }
}
