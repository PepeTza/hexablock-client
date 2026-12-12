import { SqliteSchema } from '@adapters/persistence/sqlite-schema';

import { NodeSqliteDatabase } from './fakes/node-sqlite-database';

/**
 * Moved to `fakes/node-sqlite-database.ts` (#281). Kept only for the suites
 * not migrated yet and `composition-root.test.ts`.
 */
export {
  aTemporaryDatabaseFile,
  NodeSqliteDatabase,
} from './fakes/node-sqlite-database';

/** A fresh migrated schema on a database in memory. */
export function anInMemorySchema(): {
  readonly db: NodeSqliteDatabase;
  readonly schema: SqliteSchema;
} {
  const db = new NodeSqliteDatabase();
  return { db, schema: new SqliteSchema(db) };
}
