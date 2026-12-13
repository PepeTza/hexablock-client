import { PauseGameTestAPI } from '@test/builders/pause-game/pause-game-test-api';

describe('PauseGameUseCase', () => {
  let api: PauseGameTestAPI;

  beforeEach(() => {
    api = new PauseGameTestAPI();
  });

  it('should_pause_the_game_when_the_player_pauses_a_game_in_progress', () => {
    // Given: a game in progress.

    // When
    api.whenThePlayerPauses();

    // Then
    api.thenTheGameIsPaused();
  });

  it('should_resume_the_game_when_the_player_resumes_a_paused_game', () => {
    // Given
    api.givenTheGameIsPaused();

    // When
    api.whenThePlayerResumes();

    // Then
    api.thenTheGameIsPlaying();
  });

  it('should_keep_the_game_finished_when_the_player_pauses_a_finished_game', () => {
    // Given (CU-06 A1)
    api.givenTheGameIsFinished();

    // When
    api.whenThePlayerPauses();

    // Then
    api.thenTheGameIsFinished();
  });
});
