import type {
  ISqlDatabase,
  SqlRow,
  SqlValue,
} from '@adapters/persistence/sql-database';
import { SqliteProgressRepository } from '@adapters/persistence/sqlite-progress-repository';
import { SqliteSchema } from '@adapters/persistence/sqlite-schema';
import type { GameId, PlayerProgress } from '@domain/progress/player-progress';

import { FailingSqlDatabase } from '../fakes/failing-sql-database';
import type { NodeSqliteDatabase } from '../fakes/node-sqlite-database';
import { PlayerProgressMother } from '../player-progress/player-progress-mother';
import { LocalDatabaseTestAPI } from './local-database-test-api';

/** The saved progress a test speaks of, each one from `PlayerProgressMother`. */
export type ProgressKind =
  /** Hexa Fit: fit-01 completed with 3 stars, fit-03 played and not completed. */
  | 'a-fit-progress'
  /** Hexa Fit with a high score and another level completed. */
  | 'a-later-fit-progress'
  /** Hexa Fit with half a star, which no whole-number column can hold. */
  | 'a-fit-progress-with-half-a-star'
  /** Hexa Lines: only a high score. */
  | 'a-lines-high-score'
  /** Hexa Sort: sort-01 completed in a variant without stars (0 in the domain). */
  | 'a-sort-progress-without-stars';

/** The level of `a-sort-progress-without-stars`. */
const SORT_LEVEL_ID = 'sort-01';

const EVERY_VARIANT: readonly GameId[] = [
  'hexa-lines',
  'hexa-fit',
  'hexa-sort',
  'hexa-merge',
];

/**
 * Testing API: the player's progress on the local SQLite database (RF-20,
 * HU29, RN-42). `given` records the progress already saved and whether a
 * row is corrupt or the disk fails; `when` saves it from
 * `PlayerProgressMother`, runs the action on a `SqliteProgressRepository`
 * and reads every variant back and the stars as stored; `then` checks them.
 */
export class ProgressRepositoryTestAPI extends LocalDatabaseTestAPI<SqliteProgressRepository> {
  private readonly saved: ProgressKind[] = [];
  private corruptRow = false;
  private diskFails = false;
  private readonly byGame = new Map<GameId, PlayerProgress | null>();
  /** The stars column of every level row, by level id, once read. */
  private storedStars: Map<string, unknown> | undefined;
  private loaded: PlayerProgress | null | undefined;
  private unsent: number | undefined;

  givenTheSavedProgress(...kinds: ProgressKind[]): this {
    this.saved.push(...kinds);
    return this;
  }

  /** The `completed` column of fit-01 holds text instead of 0 or 1. */
  givenAStoredRowIsCorrupt(): this {
    this.corruptRow = true;
    return this;
  }

  /** Writing the first level row of the next save fails. */
  givenTheDiskFailsHalfwayThroughASave(): this {
    this.diskFails = true;
    return this;
  }

  whenTheProgressIsSaved(kind: ProgressKind): Promise<this> {
    return this.run(async (store, db) => {
      await this.savingOn(store, db).save(progressOf(kind));
    }, this.readAll);
  }

  whenTheProgressIsLoaded(gameId: GameId): Promise<this> {
    return this.run(async (store) => {
      this.loaded = await store.findByGame(gameId);
    });
  }

  /**
   * Starts a concurrent save right after the first `progress` SELECT resolves,
   * then verifies `findByGame` still returned one consistent snapshot.
   */
  whenProgressIsLoadedWhileSaving(
    gameId: GameId,
    concurrentSave: ProgressKind,
  ): Promise<this> {
    return this.run(async (_store, db) => {
      let pendingSave: Promise<void> | undefined;
      const serialized = new SerializedSqlDatabase(db, () => {
        pendingSave = repository.save(progressOf(concurrentSave));
      });
      const repository = new SqliteProgressRepository(
        new SqliteSchema(serialized),
      );
      this.loaded = await repository.findByGame(gameId);
      await pendingSave;
    }, this.readAll);
  }

  whenThePlayerLogsOut(): Promise<this> {
    return this.run((store) => store.erase(), this.readAll);
  }

  whenTheUnsentProgressIsCounted(): Promise<this> {
    return this.run(async (store) => {
      this.unsent = await store.countUnsent();
    });
  }

  thenTheLoadedProgressIs(kind: ProgressKind): this {
    this.ensureRan();
    expect(this.loaded).toEqual(progressOf(kind));
    return this;
  }

  thenNothingIsLoaded(): this {
    this.ensureRan();
    expect(this.loaded).toBeNull();
    return this;
  }

  /** Each of these is what its variant reads back. */
  thenThePhoneHolds(...kinds: ProgressKind[]): this {
    this.ensureRan();
    for (const kind of kinds) {
      const progress = progressOf(kind);
      expect(this.byGame.get(progress.gameId)).toEqual(progress);
    }
    return this;
  }

  thenThePhoneHoldsNoProgress(): this {
    this.ensureRan();
    for (const gameId of EVERY_VARIANT) {
      expect(this.byGame.get(gameId)).toBeNull();
    }
    return this;
  }

  /** The Sort level's row keeps NULL stars, like the API contract. */
  thenTheSortLevelIsStoredWithoutStars(): this {
    this.ensureRan();
    expect(this.storedStars?.get(SORT_LEVEL_ID)).toBeNull();
    return this;
  }

  /** No row of `level_progress` is left on the phone. */
  thenNoLevelRowIsLeft(): this {
    this.ensureRan();
    expect(this.storedStars?.size).toBe(0);
    return this;
  }

  thenNothingIsUnsent(): this {
    this.ensureRan();
    expect(this.unsent).toBe(0);
    return this;
  }

  protected storeOn(schema: SqliteSchema): SqliteProgressRepository {
    return new SqliteProgressRepository(schema);
  }

  protected async holding(
    store: SqliteProgressRepository,
    db: NodeSqliteDatabase,
  ): Promise<void> {
    for (const kind of this.saved) await store.save(progressOf(kind));
    if (this.corruptRow) {
      await db.run(
        "UPDATE level_progress SET completed = 'yes' WHERE level_id = 'fit-01'",
      );
    }
  }

  private readonly readAll = async (
    store: SqliteProgressRepository,
    db: NodeSqliteDatabase,
  ): Promise<void> => {
    for (const gameId of EVERY_VARIANT) {
      this.byGame.set(gameId, await store.findByGame(gameId));
    }
    const rows = await db.all('SELECT level_id, stars FROM level_progress');
    this.storedStars = new Map(
      rows.map((row) => [String(row.level_id), row.stars]),
    );
  };

  /** The repository the next save goes through: on a failing disk if given. */
  private savingOn(
    store: SqliteProgressRepository,
    db: NodeSqliteDatabase,
  ): SqliteProgressRepository {
    if (!this.diskFails) return store;
    return new SqliteProgressRepository(
      new SqliteSchema(
        FailingSqlDatabase.failingOnce(db, 'INSERT INTO level_progress'),
      ),
    );
  }
}

function progressOf(kind: ProgressKind): PlayerProgress {
  switch (kind) {
    case 'a-fit-progress':
      return PlayerProgressMother.withTheLevels([
        { id: 'fit-01', completed: true, bestScore: 940, stars: 3 },
        { id: 'fit-03', completed: false, bestScore: 0, stars: 0 },
      ]);
    case 'a-later-fit-progress':
      return PlayerProgressMother.withTheLevels(
        [{ id: 'fit-02', completed: true, bestScore: 780, stars: 2 }],
        { highScore: 10 },
      );
    case 'a-fit-progress-with-half-a-star':
      return PlayerProgressMother.withTheLevels([
        { id: 'fit-01', completed: true, bestScore: 940, stars: 2.5 },
      ]);
    case 'a-lines-high-score':
      return PlayerProgressMother.aPlayerProgress({ highScore: 1540 });
    case 'a-sort-progress-without-stars':
      return PlayerProgressMother.withACompletedLevel({
        gameId: 'hexa-sort',
        levelId: SORT_LEVEL_ID,
        bestScore: 300,
        stars: 0,
      });
  }
}

/**
 * Serializes top-level calls and transactions (like `ExpoSqliteDatabase`)
 * and fires `onFirstProgressRead` right as the `progress` SELECT settles, so a
 * concurrent `save` exposes non-transactional multi-query reads.
 */
class SerializedSqlDatabase implements ISqlDatabase {
  private queue: Promise<unknown> = Promise.resolve();
  private fired = false;

  constructor(
    private readonly inner: ISqlDatabase,
    private readonly onFirstProgressRead: () => void,
  ) {}

  run(sql: string, params?: readonly SqlValue[]): Promise<void> {
    return this.inTurn(() => this.inner.run(sql, params));
  }

  all(sql: string, params?: readonly SqlValue[]): Promise<readonly SqlRow[]> {
    return this.inTurn(async () => {
      const rows = await this.inner.all(sql, params);
      if (!this.fired && sql.includes('FROM progress')) {
        this.fired = true;
        this.onFirstProgressRead();
      }
      return rows;
    });
  }

  transaction<T>(work: (tx: ISqlDatabase) => Promise<T>): Promise<T> {
    return this.inTurn(() =>
      this.inner.transaction((tx) => work(this.inTransaction(tx))),
    );
  }

  private inTransaction(tx: ISqlDatabase): ISqlDatabase {
    return {
      run: (sql, params) => tx.run(sql, params),
      all: async (sql, params) => {
        const rows = await tx.all(sql, params);
        if (!this.fired && sql.includes('FROM progress')) {
          this.fired = true;
          this.onFirstProgressRead();
        }
        return rows;
      },
      transaction: (work) =>
        tx.transaction((nested) => work(this.inTransaction(nested))),
    };
  }

  private inTurn<T>(step: () => Promise<T>): Promise<T> {
    const result = this.queue.then(step);
    this.queue = result.catch(() => undefined);
    return result;
  }
}
