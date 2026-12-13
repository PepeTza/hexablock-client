import { FinishGameOnceTestAPI } from '@test/builders/session-controls/finish-game-once-test-api';

describe('FinishGameOnce', () => {
  it('should_allow_retrying_finish_when_a_previous_attempt_returned_left', async () => {
    // Given
    const api = new FinishGameOnceTestAPI().givenOutcomes('left', 'saved');

    // When
    await api.whenFinishing();
    await api.whenFinishing();

    // Then
    api.thenAttemptsWere(2).thenTheRetryRanFullFinish().thenLastResultIsSaved();
  });

  it('should_propagate_rejection_and_allow_retrying_when_a_previous_attempt_rejected', async () => {
    // Given
    const api = new FinishGameOnceTestAPI().givenOutcomes('reject', 'saved');

    // When
    await api.whenFinishing();

    // Then
    api.thenTheAttemptRejectedWith('unexpected failure');

    // When: retrying after the rejection
    await api.whenFinishing();

    // Then
    api.thenAttemptsWere(2).thenTheRetryRanFullFinish().thenLastResultIsSaved();
  });

  it('should_retry_with_retry_save_flag_when_a_previous_attempt_returned_save_failed', async () => {
    // Given
    const api = new FinishGameOnceTestAPI().givenOutcomes(
      'save-failed',
      'saved',
    );

    // When
    await api.whenFinishing();
    await api.whenFinishing();

    // Then
    api
      .thenAttemptsWere(2)
      .thenTheRetryRequestedSaveOnly()
      .thenLastResultIsSaved();
  });

  it('should_cache_the_result_when_saving_succeeded', async () => {
    // Given
    const api = new FinishGameOnceTestAPI().givenOutcomes('saved');

    // When
    await api.whenFinishing();
    await api.whenFinishing();

    // Then
    api.thenAttemptsWere(1).thenLastResultIsSaved();
  });

  it('should_build_an_unsaved_result_from_the_finished_game_when_finish_fails', () => {
    // Given
    const api = new FinishGameOnceTestAPI();

    // When
    api.whenBuildingUnsavedResult();

    // Then
    api.thenTheFallbackMatchesThePlayedGame();
  });
});
