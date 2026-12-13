import { SubmitPendingScoresTestAPI } from '@test/builders/score-submission/submit-pending-scores-test-api';

describe('SubmitPendingScoresUseCase', () => {
  let api: SubmitPendingScoresTestAPI;

  beforeEach(() => {
    api = new SubmitPendingScoresTestAPI();
  });

  it('should_remove_the_score_when_the_server_accepts_it', async () => {
    // Given (CU-13)
    api.givenAQueuedScoreOfThePlayer().givenTheServerAnswers('accepted');

    // When
    await api.whenTheScoresAreSent();

    // Then
    api.thenTheReportIs({ sent: 1, dropped: 0, kept: 0 });
    api.thenTheLeaderboardTookTheScoreOnce();
    await api.thenTheOutboxIsEmpty();
  });

  it('should_drop_the_score_silently_when_the_server_finds_it_implausible', async () => {
    // Given (RN-43)
    api.givenAQueuedScoreOfThePlayer().givenTheServerAnswers('implausible');

    // When
    await api.whenTheScoresAreSent();

    // Then
    api.thenTheReportIs({ sent: 0, dropped: 1, kept: 0 }).thenNothingIsWarned();
    await api.thenTheOutboxIsEmpty();
  });

  it('should_drop_the_score_and_warn_when_the_server_rejects_its_format', async () => {
    // Given
    api.givenAQueuedScoreOfThePlayer().givenTheServerAnswers('invalid');

    // When
    await api.whenTheScoresAreSent();

    // Then
    api.thenTheReportIs({ sent: 0, dropped: 1, kept: 0 }).thenTheDropIsWarned();
    await api.thenTheOutboxIsEmpty();
  });

  it('should_keep_the_score_when_the_server_asks_to_retry_later', async () => {
    // Given (CU-13 A2)
    api.givenAQueuedScoreOfThePlayer().givenTheServerAnswers('retry-later');

    // When
    await api.whenTheScoresAreSent();

    // Then
    api.thenTheReportIs({ sent: 0, dropped: 0, kept: 1 });
    await api.thenTheOutboxHolds('player');
  });

  it('should_stop_at_the_first_rejected_token_and_keep_remaining_scores_when_the_server_answers_unauthorized', async () => {
    // Given (CU-11 A5)
    api
      .givenAQueuedScoreOfThePlayer()
      .givenAQueuedScoreOfThePlayer()
      .givenTheServerAnswers('unauthorized', 'accepted');

    // When
    await api.whenTheScoresAreSent();

    // Then
    api
      .thenTheReportIs({ sent: 0, dropped: 0, kept: 2 })
      .thenTheServerReceivedCalls(1)
      .thenTheLeaderboardTookNothing();
    await api.thenTheOutboxHolds('player', 'player');
  });

  it.each(['none', 'expired'] as const)(
    'should_keep_every_score_when_the_session_is_%s',
    async (session) => {
      // Given
      api.givenAQueuedScoreOfThePlayer().givenTheSessionIs(session);

      // When
      await api.whenTheScoresAreSent();

      // Then
      api
        .thenTheReportIs({ sent: 0, dropped: 0, kept: 1 })
        .thenTheLeaderboardTookNothing();
      await api.thenTheOutboxHolds('player');
    },
  );

  it('should_not_send_a_score_of_another_account_when_a_different_user_is_logged_in', async () => {
    // Given
    api.givenAQueuedScoreOfAnotherAccount();

    // When
    await api.whenTheScoresAreSent();

    // Then
    api
      .thenTheReportIs({ sent: 0, dropped: 0, kept: 1 })
      .thenTheLeaderboardTookNothing();
    await api.thenTheOutboxHolds('another-account');
  });

  it('should_send_the_same_session_id_when_retrying_a_kept_score', async () => {
    // Given (CU-13 A4)
    api
      .givenAQueuedScoreOfThePlayer()
      .givenTheServerAnswers('retry-later', 'accepted');

    // When
    await api.whenTheScoresAreSent();
    await api.whenTheScoresAreSentAgain();

    // Then
    api.thenTheLeaderboardTookTheScoreOnce();
  });

  it('should_send_each_score_once_when_two_submissions_start_together', async () => {
    // Given
    api.givenAQueuedScoreOfThePlayer();

    // When
    await api.whenTwoSubmissionsStartTogether();

    // Then
    api.thenTheLeaderboardTookTheScoreOnce();
  });
});
