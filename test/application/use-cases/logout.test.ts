import { LogoutTestAPI } from '@test/builders/account/logout-test-api';

describe('LogoutUseCase', () => {
  let api: LogoutTestAPI;

  beforeEach(() => {
    api = new LogoutTestAPI();
  });

  it('should_send_the_queued_scores_and_progress_before_deleting_them_when_online', async () => {
    // Given (CU-11, RN-42)
    api.givenAQueuedScoreOfThePlayer().givenQueuedProgress();

    // When
    await api.whenThePlayerLogsOut();

    // Then
    api.thenThePlayerIsLoggedOut().thenTheQueuedDataReachedTheServer();
  });

  it('should_leave_no_progress_scores_or_sync_entries_of_the_account_when_logged_out', async () => {
    // Given
    api.givenAQueuedScoreOfThePlayer().givenQueuedProgress();

    // When
    await api.whenThePlayerLogsOut();

    // Then
    api.thenThePlayerIsLoggedOut();
    await api.thenNothingOfTheAccountIsLeft();
  });

  it('should_ask_for_confirmation_and_keep_everything_when_offline_with_queued_data', async () => {
    // Given (CU-11 A3)
    api
      .givenTheServerIsOffline()
      .givenAQueuedScoreOfThePlayer()
      .givenQueuedProgress();

    // When
    await api.whenThePlayerLogsOut();

    // Then
    api.thenConfirmationIsAskedFor(2);
    await api.thenEverythingIsKept();
  });

  it('should_log_out_and_delete_the_unsent_data_when_offline_and_confirmed', async () => {
    // Given
    api
      .givenTheServerIsOffline()
      .givenAQueuedScoreOfThePlayer()
      .givenQueuedProgress();

    // When
    await api.whenThePlayerConfirmsTheLogOut();

    // Then
    api.thenThePlayerIsLoggedOut();
    await api.thenNothingOfTheAccountIsLeft();
  });

  it('should_log_out_without_asking_when_offline_with_nothing_queued', async () => {
    // Given
    api.givenTheServerIsOffline().givenSavedProgress();

    // When
    await api.whenThePlayerLogsOut();

    // Then
    api.thenThePlayerIsLoggedOut();
    await api.thenNothingOfTheAccountIsLeft();
  });

  it.each(['returns-an-error', 'throws'] as const)(
    'should_ask_for_confirmation_when_sending_unexpectedly_%s',
    async (failure) => {
      // Given
      api.givenSendingWhatIsQueued(failure).givenAQueuedScoreOfThePlayer();

      // When
      await api.whenThePlayerLogsOut();

      // Then
      api.thenConfirmationIsAskedFor(1);
    },
  );

  it('should_keep_the_scores_another_account_left_queued_when_logging_out', async () => {
    // Given
    api.givenTheServerIsOffline().givenAQueuedScoreOfAnotherAccount();

    // When
    await api.whenThePlayerLogsOut();

    // Then
    api.thenThePlayerIsLoggedOut();
    await api.thenOnlyTheScoreOfAnotherAccountIsLeft();
  });

  it('should_only_clear_the_session_when_a_guest_logs_out', async () => {
    // Given
    api.givenAGuest().givenSavedProgress();

    // When
    await api.whenThePlayerLogsOut();

    // Then
    api.thenThePlayerIsLoggedOut().thenNothingWasSent();
    await api.thenTheSavedProgressIsKept();
  });

  it('should_keep_the_session_when_erasing_the_account_data_fails', async () => {
    // Given
    api.givenErasingFails();

    // When
    await api.whenThePlayerLogsOut();

    // Then
    api.thenItFailsKeepingTheSession();
  });
});
