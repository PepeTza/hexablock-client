/** A value SQLite stores in a column: text, a number or nothing. */
export type SqlValue = string | number | null;

/** One row read back, by column name. Checked before it becomes domain data. */
export type SqlRow = Readonly<Record<string, unknown>>;

/**
 * The part of an SQL database the SQLite adapters use (D-06). It is not an
 * application port: it lets the same adapters run on `expo-sqlite` in the app
 * (`frameworks/storage/expo-sqlite-database.ts`) and on Node's built-in SQLite
 * in the tests, without importing either one.
 */
export interface ISqlDatabase {
  /** Runs one statement that returns no rows (`CREATE`, `INSERT`, `DELETE`). */
  run(sql: string, params?: readonly SqlValue[]): Promise<void>;
  /** Runs one query and returns every row. */
  all(sql: string, params?: readonly SqlValue[]): Promise<readonly SqlRow[]>;
  /**
   * Runs `work` as one transaction: every statement it runs through `tx` is
   * saved, or none is if it throws, and returns `work`'s result.
   */
  transaction<T>(work: (tx: ISqlDatabase) => Promise<T>): Promise<T>;
}
