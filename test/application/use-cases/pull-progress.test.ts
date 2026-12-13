import { PullProgressTestAPI } from '@test/builders/progress-sync/progress-sync-test-api';

describe('PullProgressUseCase', () => {
  let api: PullProgressTestAPI;

  beforeEach(() => {
    api = new PullProgressTestAPI();
  });

  it('should_merge_server_progress_into_local_when_a_session_starts', async () => {
    // Given (CU-11 step 3, RN-36): this phone has 1540 in Lines; the account
    // reached 2000 on another phone and played Fit there.
    api
      .givenTheLinesHighScoreOnThePhone(1540)
      .givenTheLinesHighScoreOnTheServer(2000)
      .givenTheFitLevelsOnTheServer({
        id: 'fit-01',
        completed: true,
        bestScore: 940,
        stars: 3,
      });

    // When
    await api.whenASessionStarts();

    // Then
    api.thenTheReportIs({ pulled: 2, queued: 2 });
    await api.thenTheLinesHighScoreOnThePhoneIs(2000);
    await api.thenTheFitLevelsOnThePhoneAre({
      id: 'fit-01',
      completed: true,
      bestScore: 940,
      stars: 3,
    });
  });

  it('should_keep_the_better_local_progress_when_the_server_has_less', async () => {
    // Given (RN-36): this phone reached 2500; the server only knows 2000.
    api
      .givenTheLinesHighScoreOnThePhone(2500)
      .givenTheLinesHighScoreOnTheServer(2000);

    // When
    await api.whenASessionStarts();

    // Then
    await api.thenTheLinesHighScoreOnThePhoneIs(2500);
  });

  it('should_keep_the_new_record_when_a_game_finishes_during_a_pull_merge', async () => {
    // Given: while pull merges 200 over 100, a game finishes with 900.
    api
      .givenTheLinesHighScoreOnThePhone(100)
      .givenTheLinesHighScoreOnTheServer(200)
      .givenAGameFinishesDuringPull(900);

    // When
    await api.whenASessionStarts();

    // Then
    await api.thenTheLinesHighScoreOnThePhoneIs(900);
  });

  it('should_queue_every_local_game_when_a_guest_registers', async () => {
    // Given (CU-10 step 7, CU-12 A3): a guest played Lines and Fit; the
    // server has nothing yet.
    api.givenTheLinesHighScoreOnThePhone(1540).givenTheFitLevelsOnThePhone({
      id: 'fit-01',
      completed: true,
      bestScore: 940,
      stars: 3,
    });

    // When
    await api.whenASessionStarts();

    // Then
    api
      .thenTheOutboxHolds(
        { owner: 'player', gameId: 'hexa-lines' },
        { owner: 'player', gameId: 'hexa-fit' },
      )
      .thenTheSyncIsStarted();
  });

  it('should_still_queue_the_local_progress_when_the_server_cannot_be_reached', async () => {
    // Given
    api.givenTheLinesHighScoreOnThePhone(1540).givenTheServerIsOffline();

    // When
    await api.whenASessionStarts();

    // Then
    api
      .thenTheReportIs({ pulled: 0, queued: 1 })
      .thenTheOutboxHolds({ owner: 'player', gameId: 'hexa-lines' })
      .thenTheSyncIsStarted();
  });

  it.each(['none', 'expired'] as const)(
    'should_pull_and_queue_nothing_when_the_session_is_%s',
    async (session) => {
      // Given
      api
        .givenTheLinesHighScoreOnThePhone(1540)
        .givenTheLinesHighScoreOnTheServer(2000)
        .givenTheSessionIs(session);

      // When
      await api.whenASessionStarts();

      // Then
      api
        .thenTheReportIs({ pulled: 0, queued: 0 })
        .thenTheOutboxHolds()
        .thenTheSyncIsNotStarted();
      await api.thenTheLinesHighScoreOnThePhoneIs(1540);
    },
  );
});
