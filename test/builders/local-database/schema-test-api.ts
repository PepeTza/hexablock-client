import type { ISqlDatabase } from '@adapters/persistence/sql-database';
import { SqlitePendingScoreStore } from '@adapters/persistence/sqlite-pending-score-store';
import { SqliteProgressRepository } from '@adapters/persistence/sqlite-progress-repository';
import { MIGRATIONS, SqliteSchema } from '@adapters/persistence/sqlite-schema';
import type { PendingScore } from '@application/ports/pending-score-store';
import type { PlayerProgress } from '@domain/progress/player-progress';

import { FailingSqlDatabase } from '../fakes/failing-sql-database';
import { NodeSqliteDatabase } from '../fakes/node-sqlite-database';
import { PlayerProgressMother } from '../player-progress/player-progress-mother';
import { PendingScoreMother } from '../score-submission/pending-score-mother';

/** What the phone had before this app version opened the database. */
type StartingFile = 'none' | 'version-1' | 'newer-than-the-app';

/**
 * Testing API: the migrations of the local database (D-06). `given` records
 * the file the phone already has and whether the first migration fails;
 * `when` creates a `NodeSqliteDatabase` fake in memory, writes that file
 * with raw SQL and opens it through the stores of this app; `then` checks
 * what the stores read, the version stored in the file and the failure.
 */
export class SqliteSchemaTestAPI {
  private starting: StartingFile = 'none';
  private firstMigrationFails = false;
  private ran = false;
  private failure: unknown;
  private failureExpected = false;
  private outbox: readonly PendingScore[] | undefined;
  private readonly progress = new Map<string, PlayerProgress | null>();
  private storedStars: readonly unknown[] = [];
  private version: unknown;

  /**
   * A phone that still has the version 1 file, with a Hexa Fit level
   * (3 stars) and a Hexa Sort level (0, its way to say "no stars").
   */
  givenAVersion1DatabaseWithAFitAndASortLevel(): this {
    this.starting = 'version-1';
    return this;
  }

  /** A newer app already moved the file past this app's version. */
  givenADatabaseNewerThanTheApp(): this {
    this.starting = 'newer-than-the-app';
    return this;
  }

  /** Creating the first table fails once, like a full disk. */
  givenTheFirstMigrationFails(): this {
    this.firstMigrationFails = true;
    return this;
  }

  /**
   * The progress and the score outbox start at once on the same schema and
   * a score is queued; then the app opens the file again.
   */
  whenTwoStoresStartAtOnceAndTheAppOpensAgain(): Promise<this> {
    return this.running(async (db, schema) => {
      await Promise.all([
        new SqliteProgressRepository(schema).findByGame('hexa-lines'),
        new SqlitePendingScoreStore(schema).add(
          PendingScoreMother.aScoreOfThePlayer(),
        ),
      ]);
      this.outbox = await new SqlitePendingScoreStore(
        new SqliteSchema(db),
      ).list();
    });
  }

  /** The score outbox reads the file. */
  whenTheAppOpensTheDatabase(): Promise<this> {
    return this.running(async (_db, schema) => {
      this.outbox = await new SqlitePendingScoreStore(schema).list();
    });
  }

  /** The progress of Hexa Fit and Hexa Sort is read from the file. */
  whenTheAppReadsTheProgress(): Promise<this> {
    return this.running(async (_db, schema) => {
      const progress = new SqliteProgressRepository(schema);
      for (const gameId of ['hexa-fit', 'hexa-sort'] as const) {
        this.progress.set(gameId, await progress.findByGame(gameId));
      }
    });
  }

  /** The first open fails; the score outbox then uses the same schema. */
  whenTheAppOpensTheDatabaseTwice(): Promise<this> {
    return this.running(async (_db, schema) => {
      await schema.open().catch((error: unknown) => {
        this.failure = error;
      });
      this.outbox = await new SqlitePendingScoreStore(schema).list();
    });
  }

  thenTheOutboxHoldsTheQueuedScore(): this {
    this.ensureRan();
    expect(this.outbox).toEqual([PendingScoreMother.aScoreOfThePlayer()]);
    return this;
  }

  thenTheOutboxIsEmpty(): this {
    this.ensureRan();
    expect(this.outbox).toEqual([]);
    return this;
  }

  /** The file is at the version of this app's last migration. */
  thenTheDatabaseIsAtTheLatestVersion(): this {
    this.ensureRan();
    expect(this.version).toBe(MIGRATIONS.length);
    return this;
  }

  /** The Fit level keeps its 3 stars; the Sort level reads 0 again. */
  thenTheOldLevelsReadAsBefore(): this {
    this.ensureRan();
    expect(this.progress.get('hexa-fit')?.levels).toEqual(
      PlayerProgressMother.withACompletedLevel({ bestScore: 940, stars: 3 })
        .levels,
    );
    expect(this.progress.get('hexa-sort')?.levels).toEqual(
      PlayerProgressMother.withACompletedLevel({
        gameId: 'hexa-sort',
        levelId: 'sort-01',
        bestScore: 300,
        stars: 0,
      }).levels,
    );
    return this;
  }

  /** Storage now keeps NULL for the Sort level, like the API contract. */
  thenTheSortLevelIsStoredWithoutStars(): this {
    this.ensureRan();
    expect(this.storedStars).toEqual([3, null]);
    return this;
  }

  /** Call it before the other `then`: they fail on an unexpected error. */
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

  private async running(
    act: (db: NodeSqliteDatabase, schema: SqliteSchema) => Promise<void>,
  ): Promise<this> {
    const db = new NodeSqliteDatabase();
    await this.writeTheStartingFile(db);
    const opened: ISqlDatabase = this.firstMigrationFails
      ? FailingSqlDatabase.failingOnce(db, 'CREATE TABLE progress')
      : db;
    try {
      await act(db, new SqliteSchema(opened));
    } catch (error: unknown) {
      this.failure = error;
    }
    const [row] = await db.all('PRAGMA user_version');
    this.version = row?.user_version;
    if (this.starting === 'version-1') {
      this.storedStars = (
        await db.all('SELECT stars FROM level_progress ORDER BY level_id')
      ).map((stored) => stored.stars);
    }
    db.close();
    this.ran = true;
    return this;
  }

  private async writeTheStartingFile(db: NodeSqliteDatabase): Promise<void> {
    if (this.starting === 'newer-than-the-app') {
      await db.run(`PRAGMA user_version = ${MIGRATIONS.length + 1}`);
    }
    if (this.starting === 'version-1') {
      await new SqliteSchema(db, MIGRATIONS.slice(0, 1)).open();
      await db.run(
        "INSERT INTO progress VALUES ('hexa-fit', 0), ('hexa-sort', 0)",
      );
      await db.run(
        `INSERT INTO level_progress VALUES
           ('hexa-fit', 'fit-01', 1, 940, 3), ('hexa-sort', 'sort-01', 1, 300, 0)`,
      );
    }
  }

  private ensureRan(): void {
    if (!this.ran) {
      throw new Error('SqliteSchemaTestAPI: call a when… method');
    }
    if (!this.failureExpected) expect(this.failure).toBeUndefined();
  }
}
