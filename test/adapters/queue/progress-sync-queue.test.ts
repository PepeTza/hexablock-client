import { ProgressSyncQueueTestAPI } from '@test/builders/outbox-queues/outbox-queue-test-api';

describe('ProgressSyncQueue', () => {
  let api: ProgressSyncQueueTestAPI;

  beforeEach(() => {
    api = new ProgressSyncQueueTestAPI();
  });

  it('should_queue_nothing_when_the_player_is_a_guest', async () => {
    // Given (CU-07 A2)
    api.givenAGuest();

    // When
    await api.whenAGameOf('hexa-lines');

    // Then
    api.thenTheOutboxHolds().thenTheSyncIsNotStarted();
  });

  it('should_queue_the_game_and_start_the_sync_when_an_account_finishes_it', async () => {
    // Given (CU-07 step 4, CU-12): a logged-in player.

    // When
    await api.whenAGameOf('hexa-lines');

    // Then
    api.thenTheOutboxHolds('hexa-lines').thenTheSyncIsStarted();
  });
});
