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

/**
 * Fake: `ISqlDatabase` on Node's built-in SQLite, a real database in
 * memory or in a file, so the SQLite adapters are tested against real SQL.
 */
export class NodeSqliteDatabase implements ISqlDatabase {
  private readonly db: DatabaseSync;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(path = ':memory:') {
    this.db = new DatabaseSync(path);
  }

  run(sql: string, params: readonly SqlValue[] = []): Promise<void> {
    return this.inTurn(() => {
      this.db.prepare(sql).run(...params);
    });
  }

  all(
    sql: string,
    params: readonly SqlValue[] = [],
  ): Promise<readonly SqlRow[]> {
    return this.inTurn(() => this.db.prepare(sql).all(...params));
  }

  transaction<T>(work: (tx: ISqlDatabase) => Promise<T>): Promise<T> {
    return this.inTurn(async () => {
      this.db.exec('BEGIN');
      try {
        const result = await work(new InNodeTransaction(this.db));
        this.db.exec('COMMIT');
        return result;
      } catch (error) {
        this.db.exec('ROLLBACK');
        throw error;
      }
    });
  }

  /** Closes the file, like the app being closed. */
  close(): void {
    this.db.close();
  }

  private inTurn<T>(step: () => T | Promise<T>): Promise<T> {
    const result = this.queue.then(step);
    this.queue = result.catch(() => undefined);
    return result;
  }
}

class InNodeTransaction implements ISqlDatabase {
  constructor(private readonly db: DatabaseSync) {}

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

  transaction<T>(work: (tx: ISqlDatabase) => Promise<T>): Promise<T> {
    return work(this);
  }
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
