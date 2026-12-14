import { CombinedLevelRepository } from '@adapters/persistence/combined-level-repository';
import { SqliteLevelStore } from '@adapters/persistence/sqlite-level-store';
import { SqliteSchema } from '@adapters/persistence/sqlite-schema';
import {
  type LevelSelection,
  LoadLevelsUseCase,
} from '@application/use-cases/load-levels';
import { LevelBuilder } from '@domain/content/level-builder';
import type { LevelDefinition } from '@domain/content/level-definition';
import { emptyProgress } from '@domain/progress/player-progress';

import { FailingSqlDatabase } from '../fakes/failing-sql-database';
import { InMemoryLevelStore } from '../fakes/in-memory-level-store';
import { InMemoryProgressRepository } from '../fakes/in-memory-progress-repository';
import { NodeSqliteDatabase } from '../fakes/node-sqlite-database';
import { RecordingLogger } from '../fakes/recording-logger';
import { LevelDataMother } from '../level-builder/level-data-mother';
import { LocalDatabaseTestAPI, noAction } from './local-database-test-api';

/** The variant of every level these tests store (`LevelDataMother`'s). */
const GAME = 'hexa-fit';

interface SourceEntry {
  readonly id: string;
  readonly order: number;
}

/**
 * Testing API: the levels bundled with the app and those downloaded, shown
 * as one list (RN-38, RN-37). `given` records the entries each source holds,
 * any saved player progress, and whether a conflict logger is attached; `when`
 * builds the levels from `LevelDataMother`, puts them in two
 * `InMemoryLevelStore` fakes under a `CombinedLevelRepository` and lists,
 * loads selection with progress, or looks one up; `then` checks what was
 * listed, found, unlocked, or logged.
 */
export class CombinedLevelRepositoryTestAPI {
  private readonly bundled: SourceEntry[] = [];
  private readonly downloaded: SourceEntry[] = [];
  private readonly completedBundledOrders: number[] = [];
  private useConflictLogger = true;
  private readonly logger = new RecordingLogger();
  private listed: readonly LevelDefinition[] | undefined;
  private selection: LevelSelection | undefined;
  private found: LevelDefinition | null | undefined;

  givenTheBundledLevels(...orders: number[]): this {
    this.bundled.push(...orders.map((order) => ({ id: idOf(order), order })));
    return this;
  }

  givenTheDownloadedLevels(...orders: number[]): this {
    this.downloaded.push(
      ...orders.map((order) => ({ id: idOf(order), order })),
    );
    return this;
  }

  /** A downloaded level at `order` whose `id` differs from the bundled one. */
  givenAConflictingDownloadedLevelAt(order: number): this {
    this.downloaded.push({ id: conflictIdOf(order), order });
    return this;
  }

  /** A downloaded level reusing a bundled level's `id` at a different `order`. */
  givenADownloadedLevelReusingBundledId(
    bundledOrder: number,
    downloadedOrder: number,
  ): this {
    this.downloaded.push({
      id: idOf(bundledOrder),
      order: downloadedOrder,
    });
    return this;
  }

  givenThePlayerCompletedBundledLevel(order: number): this {
    this.completedBundledOrders.push(order);
    return this;
  }

  givenNoConflictLogger(): this {
    this.useConflictLogger = false;
    return this;
  }

  async whenTheLevelsAreListed(): Promise<this> {
    this.listed = await this.repository().findByGame(GAME);
    return this;
  }

  async whenTheLevelSelectionIsLoaded(): Promise<this> {
    const progress = new InMemoryProgressRepository();
    if (this.completedBundledOrders.length > 0) {
      const base = emptyProgress(GAME);
      progress.holding({
        ...base,
        levels: Object.fromEntries(
          this.completedBundledOrders.map((order) => [
            idOf(order),
            { completed: true, bestScore: 500, stars: 3 },
          ]),
        ),
      });
    }
    const result = await new LoadLevelsUseCase({
      levels: this.repository(),
      progress,
    }).execute({ gameId: GAME });
    this.selection = result.fold(
      (error) => {
        throw error;
      },
      (loaded) => loaded,
    );
    return this;
  }

  async whenTheLevelIsLookedUp(order: number): Promise<this> {
    this.found = await this.repository().findById(GAME, idOf(order));
    return this;
  }

  async whenTheConflictingDownloadedLevelIsLookedUp(
    order: number,
  ): Promise<this> {
    this.found = await this.repository().findById(GAME, conflictIdOf(order));
    return this;
  }

  /** The list holds the levels at these orders, keeping original ids and orders. */
  thenTheListIs(...orders: number[]): this {
    expect(this.listed?.map((level) => [level.id, level.order])).toEqual(
      orders.map((order) => [idOf(order), order]),
    );
    return this;
  }

  thenTheLevelFoundIs(order: number): this {
    expect(this.found).toEqual(levelWith(idOf(order), order));
    return this;
  }

  thenNoLevelIsFound(): this {
    expect(this.found).toBeNull();
    return this;
  }

  thenNoConflictWasLogged(): this {
    expect(this.logger.warnings()).toHaveLength(0);
    return this;
  }

  thenAConflictWasLoggedAtOrder(order: number): this {
    expect(this.logger.warnings()).toEqual([
      {
        message: 'Ignoring conflicting level entry',
        context: {
          gameId: GAME,
          incomingId: conflictIdOf(order),
          incomingOrder: order,
          existingId: idOf(order),
          existingOrder: order,
        },
      },
    ]);
    return this;
  }

  thenAConflictWasLoggedForReusedId(
    originalOrder: number,
    incomingOrder: number,
  ): this {
    expect(this.logger.warnings()).toEqual([
      {
        message: 'Ignoring conflicting level entry',
        context: {
          gameId: GAME,
          incomingId: idOf(originalOrder),
          incomingOrder,
          existingId: idOf(originalOrder),
          existingOrder: originalOrder,
        },
      },
    ]);
    return this;
  }

  thenTheSelectionShowsCompletedAndUnlocked(
    completedOrder: number,
    unlockedOrder: number,
  ): this {
    const levels = this.selection?.levels ?? [];
    const completedEntry = levels.find(
      (entry) => entry.order === completedOrder,
    );
    const unlockedEntry = levels.find((entry) => entry.order === unlockedOrder);
    expect(completedEntry).toMatchObject({
      id: idOf(completedOrder),
      order: completedOrder,
      completed: true,
      locked: false,
      stars: 3,
    });
    expect(unlockedEntry).toMatchObject({
      id: idOf(unlockedOrder),
      order: unlockedOrder,
      completed: false,
      locked: false,
    });
    return this;
  }

  private repository(): CombinedLevelRepository<LevelDefinition> {
    const bundled = new InMemoryLevelStore();
    bundled.holding(this.bundled.map(({ id, order }) => levelWith(id, order)));
    const downloaded = new InMemoryLevelStore();
    downloaded.holding(
      this.downloaded.map(({ id, order }) => levelWith(id, order)),
    );
    return this.useConflictLogger
      ? CombinedLevelRepository.withConflictLogger(
          this.logger,
          bundled,
          downloaded,
        )
      : new CombinedLevelRepository(bundled, downloaded);
  }
}

/**
 * Testing API: the downloaded levels on the local SQLite database (CU-15,
 * RN-38). `given` records the orders already downloaded and whether the
 * disk fails; `when` stores them, runs the action on a `SqliteLevelStore`
 * and reads every stored level; `then` checks them.
 */
export class SqliteLevelStoreTestAPI extends LocalDatabaseTestAPI<SqliteLevelStore> {
  private readonly downloaded: number[] = [];
  private failingInsert: number | undefined;
  private stored: readonly LevelDefinition[] | undefined;
  private found: LevelDefinition | null | undefined;

  givenTheDownloadedLevels(...orders: number[]): this {
    this.downloaded.push(...orders);
    return this;
  }

  /** Writing the `nth` level of the next download fails. */
  givenTheDiskFailsOnTheLevel(nth: number): this {
    this.failingInsert = nth;
    return this;
  }

  whenTheLevelsAreDownloaded(...orders: number[]): Promise<this> {
    return this.run(async (store, db) => {
      await this.downloadingOn(store, db).append(orders.map(levelAt));
    }, this.readAll);
  }

  /** The server sends a level already stored again, with another spec. */
  whenTheLevelIsDownloadedAgainWithAnotherSpec(order: number): Promise<this> {
    return this.run(async (store) => {
      await store.append([
        LevelBuilder.fromData(
          LevelDataMother.aLevelData({
            id: idOf(order),
            order,
            spec: { example: [{ value: 99 }] },
          }),
        ),
      ]);
    }, this.readAll);
  }

  whenTheLevelsAreListed(): Promise<this> {
    return this.run(noAction, this.readAll);
  }

  whenTheLevelIsLookedUp(order: number): Promise<this> {
    return this.run(async (store) => {
      this.found = await store.findById(GAME, idOf(order));
    });
  }

  /** The phone holds exactly the levels at these orders, whole, in order. */
  thenTheStoredLevelsAre(...orders: number[]): this {
    this.ensureRan();
    expect(this.stored).toEqual(orders.map(levelAt));
    return this;
  }

  thenNothingIsStored(): this {
    return this.thenTheStoredLevelsAre();
  }

  thenTheLevelFoundIs(order: number): this {
    this.ensureRan();
    expect(this.found).toEqual(levelAt(order));
    return this;
  }

  thenNoLevelIsFound(): this {
    this.ensureRan();
    expect(this.found).toBeNull();
    return this;
  }

  protected storeOn(schema: SqliteSchema): SqliteLevelStore {
    return new SqliteLevelStore(schema);
  }

  protected async holding(store: SqliteLevelStore): Promise<void> {
    if (this.downloaded.length > 0) {
      await store.append(this.downloaded.map(levelAt));
    }
  }

  private readonly readAll = async (store: SqliteLevelStore): Promise<void> => {
    this.stored = await store.findByGame(GAME);
  };

  /** The store the next download goes through: on a failing disk if given. */
  private downloadingOn(
    store: SqliteLevelStore,
    db: NodeSqliteDatabase,
  ): SqliteLevelStore {
    if (this.failingInsert === undefined) return store;
    return new SqliteLevelStore(
      new SqliteSchema(
        FailingSqlDatabase.failingOnce(
          db,
          'INSERT INTO levels',
          this.failingInsert,
        ),
      ),
    );
  }
}

function levelAt(order: number): LevelDefinition {
  return levelWith(idOf(order), order);
}

function levelWith(id: string, order: number): LevelDefinition {
  return LevelBuilder.fromData(LevelDataMother.aLevelData({ id, order }));
}

function idOf(order: number): string {
  return `level-${order}`;
}

function conflictIdOf(order: number): string {
  return `server-conflict-${order}`;
}
