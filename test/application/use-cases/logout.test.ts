import { aLogoutScenario } from '@test/builders/logout-test-builder';

const CONFIRMED = { confirmDataLoss: true };
const FIRST_ATTEMPT = { confirmDataLoss: false };

describe('LogoutUseCase', () => {
  it('should_send_the_queued_scores_and_progress_before_deleting_them_when_online', async () => {
    // Arrange
    const { logout, scoreApi, progressApi } = await aLogoutScenario()
      .withQueuedScore()
      .withQueuedProgress()
      .build();

    // Act
    const outcome = await logout.execute(FIRST_ATTEMPT);

    // Assert
    expect(outcome.isRight() && outcome.value).toEqual({
      status: 'logged-out',
    });
    expect(scoreApi.calls).toHaveLength(1);
    expect(progressApi.pushed).toHaveLength(1);
  });

  it('should_leave_no_progress_scores_or_sync_entries_of_the_account_when_logged_out', async () => {
    // Arrange
    const { logout, sessions, scores, syncs, progress } =
      await aLogoutScenario().withQueuedScore().withQueuedProgress().build();

    // Act
    await logout.execute(FIRST_ATTEMPT);

    // Assert
    expect(sessions.session).toBeNull();
    expect(await scores.list()).toEqual([]);
    expect(syncs.entries).toEqual([]);
    expect(await progress.findByGame('hexa-lines')).toBeNull();
  });

  it('should_ask_for_confirmation_and_keep_everything_when_offline_with_queued_data', async () => {
    // Arrange
    const { logout, sessions, scores, syncs, progress } =
      await aLogoutScenario()
        .offline()
        .withQueuedScore()
        .withQueuedProgress()
        .build();

    // Act
    const outcome = await logout.execute(FIRST_ATTEMPT);

    // Assert
    expect(outcome.isRight() && outcome.value).toEqual({
      status: 'confirmation-required',
      unsent: 2,
    });
    expect(sessions.session).not.toBeNull();
    expect(await scores.list()).toHaveLength(1);
    expect(syncs.entries).toHaveLength(1);
    expect(await progress.findByGame('hexa-lines')).not.toBeNull();
  });

  it('should_log_out_and_delete_the_unsent_data_when_offline_and_confirmed', async () => {
    // Arrange
    const { logout, sessions, scores, syncs, progress } =
      await aLogoutScenario()
        .offline()
        .withQueuedScore()
        .withQueuedProgress()
        .build();

    // Act
    const outcome = await logout.execute(CONFIRMED);

    // Assert
    expect(outcome.isRight() && outcome.value).toEqual({
      status: 'logged-out',
    });
    expect(sessions.session).toBeNull();
    expect(await scores.list()).toEqual([]);
    expect(syncs.entries).toEqual([]);
    expect(await progress.findByGame('hexa-lines')).toBeNull();
  });

  it('should_log_out_without_asking_when_offline_with_nothing_queued', async () => {
    // Arrange
    const { logout, sessions, progress } = await aLogoutScenario()
      .offline()
      .withSavedProgress()
      .build();

    // Act
    const outcome = await logout.execute(FIRST_ATTEMPT);

    // Assert
    expect(outcome.isRight() && outcome.value).toEqual({
      status: 'logged-out',
    });
    expect(sessions.session).toBeNull();
    expect(await progress.findByGame('hexa-lines')).toBeNull();
  });

  it('should_ask_for_confirmation_when_sending_fails_unexpectedly', async () => {
    // Arrange
    const { logout, sessions } = await aLogoutScenario()
      .withFailingSend()
      .withQueuedScore()
      .build();

    // Act
    const outcome = await logout.execute(FIRST_ATTEMPT);

    // Assert
    expect(outcome.isRight() && outcome.value).toEqual({
      status: 'confirmation-required',
      unsent: 1,
    });
    expect(sessions.session).not.toBeNull();
  });

  it('should_keep_the_scores_another_account_left_queued_when_logging_out', async () => {
    // Arrange
    const { logout, scores } = await aLogoutScenario()
      .offline()
      .withQueuedScore({ sessionId: 'other-score', userId: 'user-2' })
      .build();

    // Act
    const outcome = await logout.execute(FIRST_ATTEMPT);

    // Assert
    expect(outcome.isRight() && outcome.value).toEqual({
      status: 'logged-out',
    });
    expect((await scores.list()).map((score) => score.userId)).toEqual([
      'user-2',
    ]);
  });

  it('should_only_clear_the_session_when_a_guest_logs_out', async () => {
    // Arrange
    const { logout, progress, scoreApi } = await aLogoutScenario()
      .asGuest()
      .withSavedProgress()
      .build();

    // Act
    const outcome = await logout.execute(FIRST_ATTEMPT);

    // Assert
    expect(outcome.isRight() && outcome.value).toEqual({
      status: 'logged-out',
    });
    expect(scoreApi.calls).toEqual([]);
    expect(await progress.findByGame('hexa-lines')).not.toBeNull();
  });

  it('should_keep_the_session_when_erasing_the_account_data_fails', async () => {
    // Arrange
    const { logout, sessions } = await aLogoutScenario()
      .withFailingErase()
      .build();

    // Act
    const attempt = logout.execute(FIRST_ATTEMPT);

    // Assert
    await expect(attempt).rejects.toThrow('disk full');
    expect(sessions.session).not.toBeNull();
  });
});
