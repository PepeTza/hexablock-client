import { PendingProgressSyncStoreTestAPI } from '@test/builders/local-database/outbox-store-test-apis';

describe('SqlitePendingProgressSyncStore', () => {
  let api: PendingProgressSyncStoreTestAPI;

  beforeEach(() => {
    api = new PendingProgressSyncStoreTestAPI();
  });

  it('should_keep_one_entry_when_the_same_game_is_queued_twice', async () => {
    // Given (CU-12): nothing queued yet.

    // When
    await api.whenThePlayerQueues('hexa-lines', 'hexa-fit', 'hexa-lines');

    // Then
    api.thenThePlayersOutboxHolds('hexa-lines', 'hexa-fit');
  });

  it('should_remove_only_that_entry_when_it_is_synced', async () => {
    // Given: the same variant waits for two accounts.
    api
      .givenThePlayerQueued('hexa-lines')
      .givenAnotherAccountQueued('hexa-lines');

    // When
    await api.whenThePlayersVariantIsSynced('hexa-lines');

    // Then
    api.thenOnlyTheOtherAccountsEntryIsLeft('hexa-lines');
  });

  it('should_count_only_that_accounts_entries_when_its_unsent_syncs_are_counted', async () => {
    // Given (RN-42)
    api
      .givenThePlayerQueued('hexa-lines', 'hexa-fit')
      .givenAnotherAccountQueued('hexa-lines');

    // When
    await api.whenThePlayersUnsentSyncsAreCounted();

    // Then
    api.thenTheUnsentCountIs(2);
  });

  it('should_erase_only_that_accounts_entries_when_the_account_logs_out', async () => {
    // Given (RN-42)
    api
      .givenThePlayerQueued('hexa-lines', 'hexa-fit')
      .givenAnotherAccountQueued('hexa-lines');

    // When
    await api.whenThePlayerLogsOut();

    // Then
    api.thenOnlyTheOtherAccountsEntryIsLeft('hexa-lines');
  });
});
