import { ProgressSyncQueue } from '@adapters/queue/progress-sync-queue';
import {
  aSession,
  FakeAuthSessionStore,
} from '@test/builders/auth-test-builder';
import {
  FakePendingProgressSyncStore,
  SpySync,
} from '@test/builders/progress-sync-test-builder';

describe('ProgressSyncQueue', () => {
  it('should_queue_nothing_when_the_player_is_a_guest', async () => {
    // Arrange
    const pending = new FakePendingProgressSyncStore();
    const sync = new SpySync();
    const queue = new ProgressSyncQueue({
      pending,
      sessions: new FakeAuthSessionStore(null),
      sync,
    });

    // Act
    await queue.enqueue('hexa-lines');

    // Assert
    expect(pending.entries).toEqual([]);
    expect(sync.runs).toBe(0);
  });

  it('should_queue_the_game_and_start_the_sync_when_an_account_finishes_it', async () => {
    // Arrange
    const pending = new FakePendingProgressSyncStore();
    const sync = new SpySync();
    const queue = new ProgressSyncQueue({
      pending,
      sessions: new FakeAuthSessionStore(aSession()),
      sync,
    });

    // Act
    await queue.enqueue('hexa-lines');

    // Assert
    expect(pending.entries).toEqual([
      { userId: aSession().userId, gameId: 'hexa-lines' },
    ]);
    expect(sync.runs).toBe(1);
  });
});
