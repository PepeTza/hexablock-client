import { DemoReplayTestAPI } from '@test/builders/demo-replay/demo-replay-test-api';

describe('DemoReplay', () => {
  let api: DemoReplayTestAPI;

  beforeEach(() => {
    api = new DemoReplayTestAPI();
  });

  it('should_expose_unit_corners_when_reading_a_demo_frame', () => {
    // Given (#118): a demo that fills three cells.

    // When
    api.whenTheFirstFrameIsRead();

    // Then
    api.thenEveryCellHasItsCorners();
  });

  it('should_replay_the_same_frames_when_the_demo_runs_twice', () => {
    // Given (RN-05): the same seed and moves.

    // When
    api.whenTheDemoIsPlayedThroughTwice();

    // Then
    api.thenBothRunsShowTheSameGame();
  });

  it('should_show_each_move_on_the_board_when_it_is_played', () => {
    // Given: a demo that fills three cells.

    // When
    api.whenTheDemoPlays(1);

    // Then: through the variant's renderer.
    api.thenTheBoardShowsTheFirstMoves(1);
  });

  it('should_start_again_from_the_first_board_when_the_last_move_was_played', () => {
    // Given: a demo of three moves.

    // When
    api.whenTheDemoPlays(4);

    // Then: a loop.
    api.thenTheLastStepStartsAgain().thenTheBoardShowsTheFirstMoves(0);
  });

  it('should_play_the_first_move_again_when_the_demo_steps_after_starting_again', () => {
    // Given: a demo of three moves.

    // When: the three moves, the restart and one step more.
    api.whenTheDemoPlays(5);

    // Then
    api.thenTheBoardShowsTheFirstMoves(1);
  });

  it('should_start_again_when_the_engine_rejects_a_move', () => {
    // Given
    api.givenTheSecondMoveRepeatsACell();

    // When
    api.whenTheDemoPlays(2);

    // Then: the demo never freezes on a stale script.
    api.thenTheLastStepStartsAgain().thenTheBoardShowsTheFirstMoves(0);
  });

  it('should_start_again_when_the_rules_throw_on_a_move', () => {
    // Given
    api.givenTheSecondMoveBreaksTheRules();

    // When
    api.whenTheDemoPlays(2);

    // Then: a demo is an extra; it never breaks the menu.
    api.thenTheLastStepStartsAgain().thenTheBoardShowsTheFirstMoves(0);
  });
});
