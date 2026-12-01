import type { ISqlDatabase } from './sql-database';

/** The statements that take the database from one version to the next. */
export type Migration = readonly string[];

/**
 * The local database, one entry per version (D-06). A new requirement adds a
 * new entry at the end; existing entries never change, because phones that
 * already ran them keep their data.
 *
 * Version 1: one row per variant (`progress`), one row per played level
 * (`level_progress`) and the outbox of scores not sent yet (`pending_scores`).
 * Version 2: optional stars in `level_progress` and the progress sync outbox
 * (`pending_progress_syncs`, #74).
 * Version 3: the levels downloaded from the server (`levels`) and the last
 * downloaded seed configuration (`seed_configs`), so both work offline
 * (CU-15, RN-38, RN-05, #91).
 * Version 4: the device settings (`settings`, one value per key), such as
 * the language the player chose (CU-09, RN-41, #66).
 * Rule values (stars, limits) are not checked here: the domain owns them.
 */
export const MIGRATIONS: readonly Migration[] = [
  [
    `CREATE TABLE progress (
      game_id TEXT PRIMARY KEY NOT NULL,
      high_score INTEGER NOT NULL
    )`,
    `CREATE TABLE level_progress (
      game_id TEXT NOT NULL,
      level_id TEXT NOT NULL,
      completed INTEGER NOT NULL,
      best_score INTEGER NOT NULL,
      stars INTEGER NOT NULL,
      PRIMARY KEY (game_id, level_id)
    )`,
    `CREATE TABLE pending_scores (
      session_id TEXT PRIMARY KEY NOT NULL,
      user_id TEXT NOT NULL,
      game_id TEXT NOT NULL,
      level_id TEXT,
      score INTEGER NOT NULL,
      seed INTEGER,
      move_count INTEGER NOT NULL,
      duration_ms INTEGER NOT NULL,
      finished_at INTEGER NOT NULL
    )`,
  ],
  [
    // Stars become optional in storage: a completed level of a variant
    // without stars (Hexa Sort) is stored with NULL instead of 0, like the
    // API contract. SQLite cannot change a column, so the table is rebuilt.
    `CREATE TABLE level_progress_next (
      game_id TEXT NOT NULL,
      level_id TEXT NOT NULL,
      completed INTEGER NOT NULL,
      best_score INTEGER NOT NULL,
      stars INTEGER,
      PRIMARY KEY (game_id, level_id)
    )`,
    `INSERT INTO level_progress_next
       SELECT game_id, level_id, completed, best_score,
              CASE WHEN completed = 1 AND stars = 0 THEN NULL ELSE stars END
         FROM level_progress`,
    'DROP TABLE level_progress',
    'ALTER TABLE level_progress_next RENAME TO level_progress',
    // The progress sync outbox (CU-12): one entry per account and variant.
    `CREATE TABLE pending_progress_syncs (
      user_id TEXT NOT NULL,
      game_id TEXT NOT NULL,
      PRIMARY KEY (user_id, game_id)
    )`,
  ],
  [
    // A published level never changes (RN-37): its spec is kept as the JSON
    // text the server sent and rebuilt with the LevelBuilder when read.
    `CREATE TABLE levels (
      id TEXT PRIMARY KEY NOT NULL,
      game_id TEXT NOT NULL,
      level_order INTEGER NOT NULL,
      schema_version INTEGER NOT NULL,
      published_at TEXT NOT NULL,
      spec TEXT NOT NULL
    )`,
    // One row per variant (level_id '') or per Hexa Sort level.
    `CREATE TABLE seed_configs (
      game_id TEXT NOT NULL,
      level_id TEXT NOT NULL,
      mode TEXT NOT NULL,
      value INTEGER,
      PRIMARY KEY (game_id, level_id)
    )`,
  ],
  [
    // Device settings (RN-41): never synced, one row per setting.
    `CREATE TABLE settings (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    )`,
  ],
];

/**
 * Brings the database up to the latest version before the stores use it.
 * SQLite keeps the version number in the file (`PRAGMA user_version`), so
 * each migration runs once per phone, inside a transaction with its version
 * bump. Source: SQLite, "PRAGMA user_version":
 * https://www.sqlite.org/pragma.html#pragma_user_version
 */
export class SqliteSchema {
  private ready: Promise<ISqlDatabase> | undefined;

  constructor(
    private readonly db: ISqlDatabase,
    private readonly migrations: readonly Migration[] = MIGRATIONS,
  ) {}

  /**
   * The migrated database. Every store waits on the same run, and a failed
   * run is forgotten so the next call tries again.
   */
  open(): Promise<ISqlDatabase> {
    this.ready ??= this.migrate().catch((error: unknown) => {
      this.ready = undefined;
      throw error;
    });
    return this.ready;
  }

  private async migrate(): Promise<ISqlDatabase> {
    const current = await this.currentVersion();
    if (current > this.migrations.length) {
      // An older app on a newer database would misread data it does not know.
      throw new Error('The local database is newer than this app');
    }
    for (let version = current; version < this.migrations.length; version++) {
      const statements = this.migrations[version] ?? [];
      await this.db.transaction(async (tx) => {
        for (const statement of statements) {
          await tx.run(statement);
        }
        // PRAGMA takes no parameters; the value is a loop counter, not input.
        await tx.run(`PRAGMA user_version = ${version + 1}`);
      });
    }
    return this.db;
  }

  private async currentVersion(): Promise<number> {
    const [row] = await this.db.all('PRAGMA user_version');
    const version = row?.user_version;
    if (typeof version !== 'number') {
      throw new Error('The local database did not report its version');
    }
    return version;
  }
}
