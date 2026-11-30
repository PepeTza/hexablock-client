import { SqlitePendingScoreStore } from '@adapters/persistence/sqlite-pending-score-store';
import { SqliteSchema } from '@adapters/persistence/sqlite-schema';
import {
  anInMemorySchema,
  aTemporaryDatabaseFile,
  NodeSqliteDatabase,
} from '@test/builders/node-sqlite-database';
import { aPendingScore } from '@test/builders/score-test-builder';

describe('SqlitePendingScoreStore', () => {
  it('should_list_the_scores_in_the_order_they_were_added', async () => {
    // Arrange
    const store = new SqlitePendingScoreStore(anInMemorySchema().schema);
    const first = aPendingScore({ sessionId: 'z-first' });
    const second = aPendingScore({ sessionId: 'a-second', score: 300 });

    // Act
    await store.add(first);
    await store.add(second);
    const listed = await store.list();

    // Assert
    expect(listed).toEqual([first, second]);
  });

  it('should_keep_the_pending_scores_when_the_database_is_opened_again', async () => {
    // Arrange
    const file = aTemporaryDatabaseFile();
    try {
      const before = new NodeSqliteDatabase(file.path);
      await new SqlitePendingScoreStore(new SqliteSchema(before)).add(
        aPendingScore(),
      );
      before.close();

      // Act
      const after = new NodeSqliteDatabase(file.path);
      const listed = await new SqlitePendingScoreStore(
        new SqliteSchema(after),
      ).list();
      after.close();

      // Assert
      expect(listed).toEqual([aPendingScore()]);
    } finally {
      file.cleanUp();
    }
  });

  it('should_remove_only_that_score_when_one_is_sent', async () => {
    // Arrange
    const store = new SqlitePendingScoreStore(anInMemorySchema().schema);
    const sent = aPendingScore({ sessionId: 'sent' });
    const waiting = aPendingScore({ sessionId: 'waiting' });
    await store.add(sent);
    await store.add(waiting);

    // Act
    await store.remove('sent');

    // Assert
    expect(await store.list()).toEqual([waiting]);
  });

  it('should_keep_no_level_and_no_seed_when_the_game_has_none', async () => {
    // Arrange
    const store = new SqlitePendingScoreStore(anInMemorySchema().schema);
    const withLevel = aPendingScore({
      sessionId: 'fit',
      gameId: 'hexa-fit',
      levelId: 'fit-01',
      seed: null,
    });
    const withSeed = aPendingScore({ sessionId: 'lines', levelId: null });

    // Act
    await store.add(withLevel);
    await store.add(withSeed);

    // Assert
    expect(await store.list()).toEqual([withLevel, withSeed]);
  });
});
