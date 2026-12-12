import { CombinedLevelRepository } from '@adapters/persistence/combined-level-repository';
import { SqliteLevelStore } from '@adapters/persistence/sqlite-level-store';
import { SqliteSchema } from '@adapters/persistence/sqlite-schema';
import { LevelBuilder } from '@domain/content/level-builder';
import type { LevelDefinition } from '@domain/content/level-definition';

import { FailingSqlDatabase } from '../fakes/failing-sql-database';
import { InMemoryLevelStore } from '../fakes/in-memory-level-store';
import { NodeSqliteDatabase } from '../fakes/node-sqlite-database';
import { LevelDataMother } from '../level-builder/level-data-mother';
import { LocalDatabaseTestAPI, noAction } from './local-database-test-api';

/** The variant of every level these tests store (`LevelDataMother`'s). */
const GAME = 'hexa-fit';

/**
 * Testing API: the levels bundled with the app and those downloaded, shown
 * as one list (RN-38, RN-37). `given` records the orders each source holds;
 * `when` builds the levels from `LevelDataMother`, puts them in two
 * `InMemoryLevelStore` fakes under a `CombinedLevelRepository` and lists or
 * looks one up; `then` checks what was listed or found.
 */
export class CombinedLevelRepositoryTestAPI {
  /** The bundled levels by order; `fixture` marks a temporary one. */
  private readonly bundled: {
    readonly order: number;
    readonly fixture: boolean;
  }[] = [];
  private readonly downloaded: number[] = [];
  private listed: readonly LevelDefinition[] | undefined;
  private found: LevelDefinition | null | undefined;

  givenTheBundledLevels(...orders: number[]): this {
    this.bundled.push(...orders.map((order) => ({ order, fixture: false })));
    return this;
  }

  /** A temporary bundled fixture at `order`, with an id the server never uses. */
  givenABundledFixtureAt(order: number): this {
    this.bundled.push({ order, fixture: true });
    return this;
  }

  givenTheDownloadedLevels(...orders: number[]): this {
    this.downloaded.push(...orders);
    return this;
  }

  async whenTheLevelsAreListed(): Promise<this> {
    this.listed = await this.repository().findByGame(GAME);
    return this;
  }

  async whenTheLevelIsLookedUp(order: number): Promise<this> {
    this.found = await this.repository().findById(GAME, idOf(order));
    return this;
  }

  /** The list holds the levels at these orders, by id, in this order. */
  thenTheListIs(...orders: number[]): this {
    expect(this.listed?.map((level) => level.id)).toEqual(orders.map(idOf));
    return this;
  }

  thenTheLevelFoundIs(order: number): this {
    expect(this.found).toEqual(levelAt(order));
    return this;
  }

  thenNoLevelIsFound(): this {
    expect(this.found).toBeNull();
    return this;
  }

  private repository(): CombinedLevelRepository<LevelDefinition> {
    const bundled = new InMemoryLevelStore();
    bundled.holding(
      this.bundled.map(({ order, fixture }) =>
        fixture ? fixtureAt(order) : levelAt(order),
      ),
    );
    const downloaded = new InMemoryLevelStore();
    downloaded.holding(this.downloaded.map(levelAt));
    return new CombinedLevelRepository(bundled, downloaded);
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
  return LevelBuilder.fromData(
    LevelDataMother.aLevelData({ id: idOf(order), order }),
  );
}

function fixtureAt(order: number): LevelDefinition {
  return LevelBuilder.fromData(
    LevelDataMother.aLevelData({ id: 'demo-level', order }),
  );
}

function idOf(order: number): string {
  return `level-${order}`;
}
