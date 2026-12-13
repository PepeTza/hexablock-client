import { ApplyMoveTestAPI } from '@test/builders/game-commands/apply-move-test-api';

describe('ApplyMoveUseCase', () => {
  let api: ApplyMoveTestAPI;

  beforeEach(() => {
    api = new ApplyMoveTestAPI();
  });

  it('should_return_the_rejection_and_keep_playing_when_the_move_is_rejected', () => {
    // Given
    api.givenTheCellIsAlreadyTaken();

    // When
    api.whenANumberIsPlaced(3);

    // Then
    api.thenTheMoveIsRejectedBecause('cell-taken').thenTheGameKeepsPlaying();
  });

  it('should_return_the_pending_outcome_when_the_move_ends_the_game', () => {
    // Given
    api.givenABoardOfOneCell();

    // When
    api.whenANumberIsPlaced(7);

    // Then
    api.thenTheMoveEndsTheGameWith('victory');
  });

  it('should_return_the_points_the_new_state_and_the_resolving_status_when_the_move_is_valid', () => {
    // Given
    api.givenAnEmptyBoard();

    // When
    api.whenANumberIsPlaced(7);

    // Then
    api
      .thenTheMoveIsAppliedFor(7)
      .thenTheOutputCarriesTheMoveEvents()
      .thenTheScoreIs(7)
      .thenTheMoveCountIs(1)
      .thenTheGameIsResolvingTheMove();
  });

  it('should_apply_the_move_of_each_variant_when_the_same_use_case_serves_two_variants', () => {
    // Given
    api.givenAnEmptyBoard();

    // When
    api.whenANumberGameAndAColourGameEachPlayAMove(5);

    // Then
    api.thenTheScoreIs(5).thenTheColourGameScores(1);
  });
});
