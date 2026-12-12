import { ScoreSubmissionQueueTestAPI } from '@test/builders/outbox-queues/outbox-queue-test-api';

describe('ScoreSubmissionQueue', () => {
  let api: ScoreSubmissionQueueTestAPI;

  beforeEach(() => {
    api = new ScoreSubmissionQueueTestAPI();
  });

  it('should_store_the_score_with_a_new_session_id_and_the_user_id_when_enqueued', async () => {
    // Given (CU-13 A4): a logged-in player.

    // When
    await api.whenGamesFinish(2);

    // Then
    await api.thenTheOutboxHolds('score-1', 'score-2');
  });

  it('should_start_a_submission_without_waiting_when_a_score_is_enqueued', async () => {
    // Given (RF-27)
    api.givenTheSubmissionHangs();

    // When
    await api.whenGamesFinish();

    // Then
    api.thenSubmissionsStarted(1);
  });

  it('should_store_nothing_when_there_is_no_session', async () => {
    // Given (CU-07 A2)
    api.givenAGuest();

    // When
    await api.whenGamesFinish();

    // Then
    api.thenFinishingTheGameDoesNotFail().thenSubmissionsStarted(0);
    await api.thenTheOutboxHolds();
  });

  it('should_not_fail_when_the_submission_throws', async () => {
    // Given
    api.givenTheSubmissionThrows();

    // When
    await api.whenGamesFinish();

    // Then
    api.thenFinishingTheGameDoesNotFail();
    await api.thenTheOutboxHolds('score-1');
  });
});
