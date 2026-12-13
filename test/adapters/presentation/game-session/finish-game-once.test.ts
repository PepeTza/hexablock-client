import { FinishGameOnceTestAPI } from '@test/builders/session-controls/finish-game-once-test-api';

describe('FinishGameOnce', () => {
  it('should_allow_retrying_finish_when_a_previous_attempt_returned_left', async () => {
    // Given
    const api = new FinishGameOnceTestAPI().givenOutcomes('left', 'saved');

    // When
    await api.whenFinishing();
    await api.whenFinishing();

    // Then
    api.thenAttemptsWere(2).thenLastResultIsSaved();
  });

  it('should_allow_retrying_finish_when_a_previous_attempt_rejected_or_failed_to_save', async () => {
    // Given
    const api = new FinishGameOnceTestAPI().givenOutcomes(
      'reject',
      'save-failed',
      'saved',
    );

    // When
    await api.whenFinishing();
    await api.whenFinishing();
    await api.whenFinishing();
    await api.whenFinishing();

    // Then: retries after reject and saveFailed, then caches once saved.
    api.thenAttemptsWere(3).thenLastResultIsSaved();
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
