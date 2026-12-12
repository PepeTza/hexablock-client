import { MoveHistoryTestAPI } from '@test/builders/game-commands/move-history-test-api';

describe('RedoMoveUseCase', () => {
  let api: MoveHistoryTestAPI;

  beforeEach(() => {
    api = new MoveHistoryTestAPI().givenTheUndoPolicy('unlimited');
  });

  it('should_play_the_undone_move_again_when_redo_is_available', () => {
    // Given
    api.givenTheNumbersPlayed(5, 3).givenTheLastMoveWasUndone();

    // When
    api.whenTheUndoneMoveIsRedone();

    // Then
    api
      .thenTheMoveIsPlayedAgain()
      .thenTheScoreIs(8)
      .thenTheMoveCountIs(2)
      .thenTheGameIsPlaying()
      .thenUndoIsAvailable()
      .thenRedoIsUnavailable();
  });

  it('should_play_nothing_again_when_no_move_was_undone', () => {
    // Given
    api.givenNoMoveWasPlayed();

    // When
    api.whenTheUndoneMoveIsRedone();

    // Then
    api
      .thenNoMoveIsPlayedAgain()
      .thenTheScoreIs(0)
      .thenTheMoveCountIs(0)
      .thenTheGameIsPlaying()
      .thenUndoIsUnavailable()
      .thenRedoIsUnavailable();
  });

  it('should_play_nothing_again_when_a_new_move_followed_the_undo', () => {
    // Given
    api
      .givenTheNumbersPlayed(5)
      .givenTheLastMoveWasUndone()
      .givenANumberWasPlayedAfterTheUndo(2);

    // When
    api.whenTheUndoneMoveIsRedone();

    // Then
    api
      .thenNoMoveIsPlayedAgain()
      .thenTheScoreIs(2)
      .thenTheMoveCountIs(1)
      .thenTheGameIsPlaying()
      .thenUndoIsAvailable()
      .thenRedoIsUnavailable();
  });

  it('should_play_nothing_again_when_the_game_is_paused', () => {
    // Given
    api
      .givenTheNumbersPlayed(4)
      .givenTheLastMoveWasUndone()
      .givenTheGameIsPaused();

    // When
    api.whenTheUndoneMoveIsRedone();

    // Then
    api
      .thenNoMoveIsPlayedAgain()
      .thenTheScoreIs(0)
      .thenTheMoveCountIs(0)
      .thenTheGameIsPaused()
      .thenUndoIsUnavailable()
      .thenRedoIsUnavailable();
  });
});
