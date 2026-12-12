import { MoveHistoryTestAPI } from '@test/builders/game-commands/move-history-test-api';

describe('UndoMoveUseCase', () => {
  let api: MoveHistoryTestAPI;

  beforeEach(() => {
    api = new MoveHistoryTestAPI();
  });

  it('should_take_back_the_last_move_and_allow_undo_and_redo_when_more_moves_remain', () => {
    // Given
    api.givenTheUndoPolicy('unlimited').givenTheNumbersPlayed(5, 3);

    // When
    api.whenTheLastMoveIsUndone();

    // Then
    api
      .thenTheMoveIsTakenBack()
      .thenTheScoreIs(5)
      .thenTheMoveCountIs(1)
      .thenTheGameIsPlaying()
      .thenUndoIsAvailable()
      .thenRedoIsAvailable();
  });

  it('should_take_back_the_move_without_allowing_redo_when_the_variant_allows_a_single_undo', () => {
    // Given
    api.givenTheUndoPolicy('singleUndo').givenTheNumbersPlayed(4);

    // When
    api.whenTheLastMoveIsUndone();

    // Then
    api
      .thenTheMoveIsTakenBack()
      .thenTheScoreIs(0)
      .thenTheMoveCountIs(0)
      .thenUndoIsUnavailable()
      .thenRedoIsUnavailable();
  });

  it('should_take_back_nothing_when_the_single_undo_was_already_used', () => {
    // Given
    api
      .givenTheUndoPolicy('singleUndo')
      .givenTheNumbersPlayed(4)
      .givenTheLastMoveWasUndone();

    // When
    api.whenTheLastMoveIsUndone();

    // Then
    api
      .thenNoMoveIsTakenBack()
      .thenTheScoreIs(0)
      .thenTheMoveCountIs(0)
      .thenTheGameIsPlaying()
      .thenUndoIsUnavailable()
      .thenRedoIsUnavailable();
  });

  it('should_take_back_nothing_when_the_game_is_paused', () => {
    // Given
    api
      .givenTheUndoPolicy('unlimited')
      .givenTheNumbersPlayed(7)
      .givenTheGameIsPaused();

    // When
    api.whenTheLastMoveIsUndone();

    // Then
    api
      .thenNoMoveIsTakenBack()
      .thenTheScoreIs(7)
      .thenTheMoveCountIs(1)
      .thenTheGameIsPaused()
      .thenUndoIsUnavailable()
      .thenRedoIsUnavailable();
  });

  it('should_take_back_nothing_when_the_variant_disables_undo_and_no_booster_grants_one', () => {
    // Given
    api.givenTheUndoPolicy('disabled').givenTheNumbersPlayed(6);

    // When
    api.whenTheLastMoveIsUndone();

    // Then
    api.thenNoMoveIsTakenBack().thenTheScoreIs(6).thenTheMoveCountIs(1);
  });

  it('should_take_back_the_move_when_a_booster_grants_an_undo_on_a_variant_that_disables_it', () => {
    // Given
    api
      .givenTheUndoPolicy('disabled')
      .givenTheNumbersPlayed(6)
      .givenABoosterGrantsUndos(1);

    // When
    api.whenTheLastMoveIsUndone();

    // Then
    api
      .thenTheMoveIsTakenBack()
      .thenTheScoreIs(0)
      .thenTheMoveCountIs(0)
      .thenTheGameIsPlaying()
      .thenUndoIsUnavailable()
      .thenRedoIsUnavailable();
  });
});
