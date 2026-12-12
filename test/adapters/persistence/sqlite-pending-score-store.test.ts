import { PendingScoreStoreTestAPI } from '@test/builders/local-database/outbox-store-test-apis';

describe('SqlitePendingScoreStore', () => {
  let api: PendingScoreStoreTestAPI;

  beforeEach(() => {
    api = new PendingScoreStoreTestAPI();
  });

  it('should_list_the_scores_in_the_order_they_were_added', async () => {
    // Given (CU-13): ids that sort the other way round.

    // When
    await api.whenThePlayerQueues('z-first', 'a-second');

    // Then
    api.thenTheOutboxHolds('z-first', 'a-second');
  });

  it('should_keep_the_pending_scores_when_the_database_is_opened_again', async () => {
    // Given
    api.givenThePlayerQueued('score-1').givenTheAppIsClosedAndOpenedAgain();

    // When
    await api.whenTheAppReadsTheOutbox();

    // Then
    api.thenTheOutboxHolds('score-1');
  });

  it('should_remove_only_that_score_when_one_is_sent', async () => {
    // Given
    api.givenThePlayerQueued('sent', 'waiting');

    // When
    await api.whenTheScoreIsSent('sent');

    // Then
    api.thenTheOutboxHolds('waiting');
  });

  it('should_keep_no_level_and_no_seed_when_the_game_has_none', async () => {
    // Given: nothing queued yet.

    // When
    await api.whenAScoreOfALevelAndOneOfAnEndlessGameAreQueued();

    // Then
    api.thenBothScoresAreKept();
  });

  it('should_keep_one_score_when_the_same_session_id_is_added_twice', async () => {
    // Given
    api.givenThePlayerQueued('score-1');

    // When
    await api.whenTheSameSessionIsQueuedWithAnotherScore('score-1');

    // Then
    api.thenTheOutboxHolds('score-1');
  });

  it('should_refuse_a_score_with_decimals_when_it_is_queued', async () => {
    // Given
    api.givenThePlayerQueued('whole');

    // When
    await api.whenAScoreWithDecimalsIsQueued();

    // Then: refused, and the outbox still reads.
    api.thenItFailsNaming('score').thenTheOutboxHolds('whole');
  });

  it('should_count_only_that_accounts_scores_when_its_unsent_scores_are_counted', async () => {
    // Given (RN-42)
    api
      .givenThePlayerQueued('mine-1', 'mine-2')
      .givenAnotherAccountLeftAScore();

    // When
    await api.whenThePlayersUnsentScoresAreCounted();

    // Then
    api.thenTheUnsentCountIs(2);
  });

  it('should_erase_only_that_accounts_scores_when_the_account_logs_out', async () => {
    // Given (RN-42)
    api
      .givenThePlayerQueued('mine-1', 'mine-2')
      .givenAnotherAccountLeftAScore();

    // When
    await api.whenThePlayerLogsOut();

    // Then: nothing of the player's is left to warn about.
    api.thenOnlyTheOtherAccountsScoreIsLeft().thenTheUnsentCountIs(0);
  });
});
