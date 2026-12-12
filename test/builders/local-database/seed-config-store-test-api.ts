import type { SeedSettingsEntry } from '@application/ports/admin-seed-config-repository';
import type { SqliteSchema } from '@adapters/persistence/sqlite-schema';
import { SqliteSeedConfigStore } from '@adapters/persistence/sqlite-seed-config-store';
import type { SeedConfig } from '@domain/content/seed-config';
import type { GameId } from '@domain/progress/player-progress';

import type { NodeSqliteDatabase } from '../fakes/node-sqlite-database';
import { LocalDatabaseTestAPI } from './local-database-test-api';

/**
 * Hexa Sort's seed per level as the server sends it. Listed out of level
 * order on purpose: the same entries must count as unchanged in any order.
 */
const SEED_PER_LEVEL: readonly SeedSettingsEntry[] = [
  { levelId: 'sort-2', config: { mode: 'random' } },
  { levelId: 'sort-1', config: { mode: 'fixed', value: 42 } },
];

/** Where a configuration is read: a variant, or one Hexa Sort level. */
const READ_TARGETS: readonly (readonly [GameId, string | undefined])[] = [
  ['hexa-lines', undefined],
  ['hexa-merge', undefined],
  ['hexa-sort', 'sort-1'],
  ['hexa-sort', 'sort-2'],
];

/**
 * Testing API: the last downloaded seed configuration on the local SQLite
 * database (CU-15 step 5, RN-05). `given` records the configurations
 * already stored and whether a row is corrupt; `when` stores them, runs the
 * action on a `SqliteSeedConfigStore` and reads every variant and Sort level
 * back; `then` checks them and whether the store said something changed.
 */
export class SeedConfigStoreTestAPI extends LocalDatabaseTestAPI<SqliteSeedConfigStore> {
  private readonly stored: (readonly [GameId, readonly SeedSettingsEntry[]])[] =
    [];
  private corruptRow = false;
  private readonly configs = new Map<string, SeedConfig | null>();
  private found: SeedConfig | null | undefined;
  private changed: boolean | undefined;

  givenTheVariantHadTheFixedSeed(gameId: GameId, value: number): this {
    this.stored.push([gameId, variantWide({ mode: 'fixed', value })]);
    return this;
  }

  givenTheSortSeedsWereStored(): this {
    this.stored.push(['hexa-sort', SEED_PER_LEVEL]);
    return this;
  }

  /** Hexa Lines' row says "fixed" with no seed value. */
  givenAStoredConfigurationIsCorrupt(): this {
    this.corruptRow = true;
    return this;
  }

  whenTheVariantIsSetToRandomSeeds(gameId: GameId): Promise<this> {
    return this.replacing(gameId, variantWide({ mode: 'random' }));
  }

  whenTheSortSeedsAreStored(): Promise<this> {
    return this.replacing('hexa-sort', SEED_PER_LEVEL);
  }

  whenTheConfigurationIsRead(gameId: GameId): Promise<this> {
    return this.run(async (store) => {
      this.found = await store.findSeedConfig(gameId);
    });
  }

  thenNoConfigurationIsFound(): this {
    this.ensureRan();
    expect(this.found).toBeNull();
    return this;
  }

  thenTheVariantHasTheFixedSeed(gameId: GameId, value: number): this {
    return this.reads(gameId, undefined, { mode: 'fixed', value });
  }

  thenTheVariantUsesRandomSeeds(gameId: GameId): this {
    return this.reads(gameId, undefined, { mode: 'random' });
  }

  thenTheSortLevelHasTheFixedSeed(levelId: string, value: number): this {
    return this.reads('hexa-sort', levelId, { mode: 'fixed', value });
  }

  thenTheSortLevelUsesRandomSeeds(levelId: string): this {
    return this.reads('hexa-sort', levelId, { mode: 'random' });
  }

  thenItSaysItChanged(): this {
    this.ensureRan();
    expect(this.changed).toBe(true);
    return this;
  }

  thenItSaysNothingChanged(): this {
    this.ensureRan();
    expect(this.changed).toBe(false);
    return this;
  }

  protected storeOn(schema: SqliteSchema): SqliteSeedConfigStore {
    return new SqliteSeedConfigStore(schema);
  }

  protected async holding(
    store: SqliteSeedConfigStore,
    db: NodeSqliteDatabase,
  ): Promise<void> {
    for (const [gameId, entries] of this.stored) {
      await store.replace(gameId, entries);
    }
    if (this.corruptRow) {
      await db.run(
        "INSERT INTO seed_configs (game_id, level_id, mode, value) VALUES ('hexa-lines', '', 'fixed', NULL)",
      );
    }
  }

  private replacing(
    gameId: GameId,
    entries: readonly SeedSettingsEntry[],
  ): Promise<this> {
    return this.run(
      async (store) => {
        this.changed = await store.replace(gameId, entries);
      },
      async (store) => {
        for (const [game, levelId] of READ_TARGETS) {
          this.configs.set(
            keyOf(game, levelId),
            await store.findSeedConfig(game, levelId),
          );
        }
      },
    );
  }

  private reads(
    gameId: GameId,
    levelId: string | undefined,
    expected: SeedConfig,
  ): this {
    this.ensureRan();
    expect(this.configs.get(keyOf(gameId, levelId))).toEqual(expected);
    return this;
  }
}

function variantWide(config: SeedConfig): readonly SeedSettingsEntry[] {
  return [{ levelId: null, config }];
}

function keyOf(gameId: GameId, levelId: string | undefined): string {
  return `${gameId}/${levelId ?? ''}`;
}
