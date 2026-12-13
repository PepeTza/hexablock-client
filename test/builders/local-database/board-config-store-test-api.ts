import { SqliteBoardConfigStore } from '@adapters/persistence/sqlite-board-config-store';
import type { SqliteSchema } from '@adapters/persistence/sqlite-schema';

import type { NodeSqliteDatabase } from '../fakes/node-sqlite-database';
import { LocalDatabaseTestAPI } from './local-database-test-api';

/**
 * Testing API: the Hexa Merge board radius cached on the local SQLite
 * database (#348). `given` records each radius the content refresh stored,
 * in order, or a corrupt cached value; `when` stores them and reads the radius back with a
 * `SqliteBoardConfigStore`; `then` checks the radius and whether each store
 * changed what was cached.
 */
export class BoardConfigStoreTestAPI extends LocalDatabaseTestAPI<SqliteBoardConfigStore> {
  private readonly stored: number[] = [];
  private corruptRow = false;
  private changes: boolean[] = [];
  private readRadius: number | null | undefined;

  givenTheRefreshStoredTheRadius(radius: number): this {
    this.stored.push(radius);
    return this;
  }

  givenTheCachedRadiusIsCorrupt(): this {
    this.corruptRow = true;
    return this;
  }

  whenTheRadiusIsRead(): Promise<this> {
    return this.run(async (store) => {
      this.readRadius = await store.read('hexa-merge');
    });
  }

  thenTheCachedRadiusIs(radius: number): this {
    this.ensureRan();
    expect(this.readRadius).toBe(radius);
    return this;
  }

  thenNothingIsCached(): this {
    this.ensureRan();
    expect(this.readRadius).toBeNull();
    return this;
  }

  thenEachStoreChangedTheCache(...changed: boolean[]): this {
    this.ensureRan();
    expect(this.changes).toEqual(changed);
    return this;
  }

  protected storeOn(schema: SqliteSchema): SqliteBoardConfigStore {
    return new SqliteBoardConfigStore(schema);
  }

  protected async holding(
    store: SqliteBoardConfigStore,
    db: NodeSqliteDatabase,
  ): Promise<void> {
    if (this.corruptRow)
      await db.run('INSERT INTO settings (key, value) VALUES (?, ?)', [
        'board-config:hexa-merge',
        'nine',
      ]);
    this.changes = [];
    for (const radius of this.stored)
      this.changes.push(await store.replace('hexa-merge', radius));
  }
}
