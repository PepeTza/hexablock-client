import { SqlitePendingProgressSyncStore } from '@adapters/persistence/sqlite-pending-progress-sync-store';
import { anInMemorySchema } from '@test/builders/node-sqlite-database';

describe('SqlitePendingProgressSyncStore', () => {
  it('should_keep_one_entry_when_the_same_game_is_queued_twice', async () => {
    // Arrange
    const store = new SqlitePendingProgressSyncStore(anInMemorySchema().schema);
    const lines = { userId: 'user-1', gameId: 'hexa-lines' };
    const fit = { userId: 'user-1', gameId: 'hexa-fit' };

    // Act
    await store.add(lines);
    await store.add(fit);
    await store.add(lines);

    // Assert
    expect(await store.list()).toEqual([lines, fit]);
  });

  it('should_remove_only_that_entry_when_it_is_synced', async () => {
    // Arrange
    const store = new SqlitePendingProgressSyncStore(anInMemorySchema().schema);
    const mine = { userId: 'user-1', gameId: 'hexa-lines' };
    const other = { userId: 'user-2', gameId: 'hexa-lines' };
    await store.add(mine);
    await store.add(other);

    // Act
    await store.remove(mine);

    // Assert
    expect(await store.list()).toEqual([other]);
  });
});
