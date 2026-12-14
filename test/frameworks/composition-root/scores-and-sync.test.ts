import { AppScoresAndSyncTestAPI } from '@test/builders/app-wiring/app-scores-and-sync-test-api';

describe('what the composition root sends for the account', () => {
  let account: AppScoresAndSyncTestAPI;

  beforeEach(() => {
    account = new AppScoresAndSyncTestAPI();
  });

  afterEach(() => {
    account.close();
  });

  it('should_submit_pending_scores_when_a_session_starts', async () => {
    // Given
    account.givenTheScoreServerIsUnreachableAtFirst();

    // When
    await account.whenThePlayerLogsInAgainAfterFinishingAGame();

    // Then
    account.thenTheQueuedScoreWasTakenOnTheSecondTry();
  });

  it('should_send_the_progress_when_an_account_finishes_a_game', async () => {
    // Given a player logged in

    // When
    await account.whenTheAccountFinishesAGame();

    // Then
    account.thenTheServerHoldsTheProgressOfTheGame();
  });

  it('should_send_progress_queued_in_an_earlier_launch_when_the_app_opens', async () => {
    // Given
    account.givenLinesProgressQueuedInAnEarlierLaunch();

    // When
    await account.whenTheAppOpens();

    // Then
    account.thenTheServerHoldsTheQueuedProgress();
  });

  it('should_submit_scores_queued_in_an_earlier_launch_when_the_app_opens', async () => {
    // Given
    account.givenALinesScoreQueuedInAnEarlierLaunch();

    // When
    await account.whenTheAppOpens();

    // Then
    account.thenTheQueuedScoreWasSubmitted();
  });

  it('should_renew_the_active_session_when_the_app_opens', async () => {
    // Given an active session stored on the phone

    // When
    await account.whenTheAppOpensWithARenewableSession();

    // Then
    account.thenTheSessionWasRenewed();
  });
});
