// The app runs on React Native, so `tsconfig.json` loads only the Jest types.
// This test double needs Node's own modules (`node:sqlite`), so it asks for
// the Node types itself.
/// <reference types="node" />
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import type {
  ISqlDatabase,
  SqlRow,
  SqlValue,
} from '@adapters/persistence/sql-database';
import { SqliteSchema } from '@adapters/persistence/sqlite-schema';
import type { PlayerProgress } from '@domain/progress/player-progress';

/**
 * Test double: `ISqlDatabase` on Node's built-in SQLite, a real database in
 * memory or in a file, so the SQLite adapters are tested against real SQL.
 */
export class NodeSqliteDatabase implements ISqlDatabase {
  private readonly db: DatabaseSync;

  constructor(path = ':memory:') {
    this.db = new DatabaseSync(path);
  }

  run(sql: string, params: readonly SqlValue[] = []): Promise<void> {
    this.db.prepare(sql).run(...params);
    return Promise.resolve();
  }

  all(
    sql: string,
    params: readonly SqlValue[] = [],
  ): Promise<readonly SqlRow[]> {
    return Promise.resolve(this.db.prepare(sql).all(...params));
  }

  async transaction(work: (tx: ISqlDatabase) => Promise<void>): Promise<void> {
    this.db.exec('BEGIN');
    try {
      await work(this);
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  /** Closes the file, like the app being closed. */
  close(): void {
    this.db.close();
  }
}

/** A fresh migrated schema on a database in memory. */
export function anInMemorySchema(): {
  readonly db: NodeSqliteDatabase;
  readonly schema: SqliteSchema;
} {
  const db = new NodeSqliteDatabase();
  return { db, schema: new SqliteSchema(db) };
}

/** A database file in a temporary folder, removed by `cleanUp`. */
export function aTemporaryDatabaseFile(): {
  readonly path: string;
  readonly cleanUp: () => void;
} {
  const folder = mkdtempSync(join(tmpdir(), 'hexablock-db-'));
  return {
    path: join(folder, 'hexablock.db'),
    cleanUp: () => rmSync(folder, { recursive: true, force: true }),
  };
}

/** Object Mother: Hexa Fit progress with two levels played. */
export function aFitProgress(
  overrides: Partial<PlayerProgress> = {},
): PlayerProgress {
  return {
    gameId: 'hexa-fit',
    highScore: 0,
    levels: {
      'fit-01': { completed: true, bestScore: 940, stars: 3 },
      'fit-03': { completed: false, bestScore: 0, stars: 0 },
    },
    ...overrides,
  };
}
