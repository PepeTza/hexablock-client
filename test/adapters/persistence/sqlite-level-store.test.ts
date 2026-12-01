import { SqliteLevelStore } from '@adapters/persistence/sqlite-level-store';
import { SqliteSchema } from '@adapters/persistence/sqlite-schema';
import { aStoredLevel } from '@test/builders/content-test-builder';
import {
  anInMemorySchema,
  aTemporaryDatabaseFile,
  NodeSqliteDatabase,
} from '@test/builders/node-sqlite-database';

describe('SqliteLevelStore', () => {
  it('should_keep_the_downloaded_levels_in_order_when_the_database_is_opened_again', async () => {
    // Arrange
    const file = aTemporaryDatabaseFile();
    try {
      const before = new NodeSqliteDatabase(file.path);
      await new SqliteLevelStore(new SqliteSchema(before)).append([
        aStoredLevel(2),
        aStoredLevel(1),
      ]);
      before.close();

      // Act
      const after = new NodeSqliteDatabase(file.path);
      const store = new SqliteLevelStore(new SqliteSchema(after));
      const listed = await store.findByGame('hexa-sort');
      const found = await store.findById('hexa-sort', 'sort-2');
      after.close();

      // Assert
      expect(listed).toEqual([aStoredLevel(1), aStoredLevel(2)]);
      expect(found).toEqual(aStoredLevel(2));
    } finally {
      file.cleanUp();
    }
  });

  it('should_keep_a_stored_level_as_it_is_when_it_is_appended_again', async () => {
    // Arrange
    const store = new SqliteLevelStore(anInMemorySchema().schema);
    await store.append([aStoredLevel(1)]);

    // Act
    await store.append([
      { ...aStoredLevel(1), spec: { radius: 2, goals: 99 } },
    ]);

    // Assert
    expect(await store.findByGame('hexa-sort')).toEqual([aStoredLevel(1)]);
  });
});
