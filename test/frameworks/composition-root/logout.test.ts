import { AppLogoutTestAPI } from '@test/builders/app-wiring/app-logout-test-api';

describe('logging out in the composition root', () => {
  let logout: AppLogoutTestAPI;

  beforeEach(() => {
    logout = new AppLogoutTestAPI();
  });

  afterEach(() => {
    logout.close();
  });

  it('should_send_the_queued_progress_and_erase_it_from_the_phone_when_the_player_logs_out', async () => {
    // Given progress saved and queued on the phone

    // When
    await logout.whenThePlayerLogsOutWithQueuedProgress();

    // Then
    logout.thenTheQueuedProgressReachedTheServer();
    await logout.thenThePlayerIsAGuestWithNothingSavedOnThePhone();
  });

  it('should_ask_to_confirm_without_retrying_when_the_player_logs_out_offline', async () => {
    // Given
    logout.givenTheServerCannotBeReached();

    // When
    await logout.whenThePlayerLogsOutWithQueuedProgress();

    // Then
    logout
      .thenTheScreenAsksToConfirm()
      .thenTheServerWasTriedOnceWithoutWaiting();
  });
});
