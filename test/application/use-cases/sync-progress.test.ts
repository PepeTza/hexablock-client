import { SyncProgressTestAPI } from '@test/builders/progress-sync/progress-sync-test-api';

describe('SyncProgressUseCase', () => {
  let api: SyncProgressTestAPI;

  beforeEach(() => {
    api = new SyncProgressTestAPI();
  });

  it('should_store_the_merged_progress_when_the_server_answers', async () => {
    // Given (CU-12, RN-36): another phone already reached 2000.
    api
      .givenTheLinesHighScoreOnThePhone(1540)
      .givenTheLinesHighScoreOnTheServer(2000)
      .givenQueuedForThePlayer('hexa-lines');

    // When
    await api.whenTheProgressIsSynced();

    // Then
    api
      .thenTheReportIs({ synced: 1, dropped: 0, kept: 0, unreachable: 0 })
      .thenTheOutboxHolds();
    await api.thenTheLinesHighScoreOnThePhoneIs(2000);
  });

  it('should_keep_local_levels_in_progress_when_the_server_merges', async () => {
    // Given: fit-03 was started here and is not completed, so the server
    // never hears of it.
    api
      .givenTheFitLevelsOnThePhone(
        { id: 'fit-01', completed: true, bestScore: 940, stars: 3 },
        { id: 'fit-03', completed: false, bestScore: 0, stars: 0 },
      )
      .givenTheFitLevelsOnTheServer({
        id: 'fit-01',
        completed: true,
        bestScore: 990,
        stars: 3,
      })
      .givenQueuedForThePlayer('hexa-fit');

    // When
    await api.whenTheProgressIsSynced();

    // Then
    await api.thenTheFitLevelsOnThePhoneAre(
      { id: 'fit-01', completed: true, bestScore: 990, stars: 3 },
      { id: 'fit-03', completed: false, bestScore: 0, stars: 0 },
    );
  });

  it('should_keep_the_entry_when_the_network_fails', async () => {
    // Given (CU-12 A1)
    api
      .givenTheLinesHighScoreOnThePhone(1540)
      .givenQueuedForThePlayer('hexa-lines')
      .givenTheServerIsOffline();

    // When
    await api.whenTheProgressIsSynced();

    // Then
    api
      .thenTheReportIs({ synced: 0, dropped: 0, kept: 1, unreachable: 1 })
      .thenTheOutboxHolds({ owner: 'player', gameId: 'hexa-lines' });
  });

  it('should_drop_the_entry_when_the_server_rejects_it_as_invalid', async () => {
    // Given
    api
      .givenTheLinesHighScoreOnThePhone(1540)
      .givenQueuedForThePlayer('hexa-lines')
      .givenTheServerRejectsItAsInvalid();

    // When
    await api.whenTheProgressIsSynced();

    // Then
    api
      .thenTheReportIs({ synced: 0, dropped: 1, kept: 0, unreachable: 0 })
      .thenTheOutboxHolds()
      .thenTheDropIsWarned();
  });

  it('should_keep_the_entry_when_the_token_expired', async () => {
    // Given (CU-11 A5)
    api
      .givenTheLinesHighScoreOnThePhone(1540)
      .givenQueuedForThePlayer('hexa-lines')
      .givenTheServerRejectsTheToken();

    // When
    await api.whenTheProgressIsSynced();

    // Then: kept, but not worth retrying until the player logs in again.
    api
      .thenTheReportIs({ synced: 0, dropped: 0, kept: 1, unreachable: 0 })
      .thenTheOutboxHolds({ owner: 'player', gameId: 'hexa-lines' });
  });

  it('should_send_only_the_active_account_entries_when_another_account_queued_some', async () => {
    // Given
    api
      .givenTheLinesHighScoreOnThePhone(1540)
      .givenQueuedForAnotherAccount('hexa-lines')
      .givenQueuedForThePlayer('hexa-lines');

    // When
    await api.whenTheProgressIsSynced();

    // Then
    api
      .thenTheServerReceivedPushes(1)
      .thenTheOutboxHolds({ owner: 'another-account', gameId: 'hexa-lines' });
  });

  it.each(['none', 'expired'] as const)(
    'should_send_nothing_when_the_session_is_%s',
    async (session) => {
      // Given (RN-35)
      api
        .givenTheLinesHighScoreOnThePhone(1540)
        .givenQueuedForThePlayer('hexa-lines')
        .givenTheSessionIs(session);

      // When
      await api.whenTheProgressIsSynced();

      // Then
      api
        .thenTheReportIs({ synced: 0, dropped: 0, kept: 1, unreachable: 0 })
        .thenTheServerReceivedPushes(0)
        .thenTheOutboxHolds({ owner: 'player', gameId: 'hexa-lines' });
    },
  );

  it('should_keep_the_newer_progress_when_a_game_finishes_during_the_push', async () => {
    // Given: while 1540 is on its way, a game finishes with 1800.
    api
      .givenTheLinesHighScoreOnThePhone(1540)
      .givenQueuedForThePlayer('hexa-lines')
      .givenAGameFinishesWhileSending(1800);

    // When
    await api.whenTheProgressIsSynced();

    // Then: 1800 is kept, and stays queued to be sent too.
    api.thenTheOutboxHolds({ owner: 'player', gameId: 'hexa-lines' });
    await api.thenTheLinesHighScoreOnThePhoneIs(1800);
  });

  it('should_keep_the_new_record_and_entry_queued_when_a_game_finishes_between_reread_and_save', async () => {
    // Given: a game finishes with 900 while the sync is between re-read and save.
    api
      .givenTheLinesHighScoreOnThePhone(100)
      .givenQueuedForThePlayer('hexa-lines')
      .givenAGameFinishesBetweenRereadAndSave(900);

    // When
    await api.whenTheProgressIsSynced();

    // Then: 900 is kept and stays queued to sync.
    api.thenTheOutboxHolds({ owner: 'player', gameId: 'hexa-lines' });
    await api.thenTheLinesHighScoreOnThePhoneIs(900);
  });

  it('should_wait_for_the_running_sync_when_called_twice', async () => {
    // Given
    api
      .givenTheLinesHighScoreOnThePhone(1540)
      .givenQueuedForThePlayer('hexa-lines');

    // When
    await api.whenTheSyncIsStartedTwiceAtOnce();

    // Then: never two pushes at once, and the entry was sent once.
    api.thenNoTwoPushesRanAtOnce().thenTheServerReceivedPushes(1);
  });

  it('should_drop_the_entry_when_local_progress_is_missing', async () => {
    // Given
    api.givenQueuedForThePlayer('hexa-lines');

    // When
    await api.whenTheProgressIsSynced();

    // Then
    api.thenTheServerReceivedPushes(0).thenTheOutboxHolds();
  });

  it('should_stop_at_the_first_rejected_token_when_several_games_wait', async () => {
    // Given
    api
      .givenTheLinesHighScoreOnThePhone(1540)
      .givenTheFitLevelsOnThePhone({
        id: 'fit-01',
        completed: true,
        bestScore: 940,
        stars: 3,
      })
      .givenQueuedForThePlayer('hexa-lines', 'hexa-fit')
      .givenTheServerRejectsTheToken();

    // When
    await api.whenTheProgressIsSynced();

    // Then
    api
      .thenTheServerReceivedPushes(1)
      .thenTheReportIs({ synced: 0, dropped: 0, kept: 2, unreachable: 0 })
      .thenTheOutboxHolds(
        { owner: 'player', gameId: 'hexa-lines' },
        { owner: 'player', gameId: 'hexa-fit' },
      );
  });
});
