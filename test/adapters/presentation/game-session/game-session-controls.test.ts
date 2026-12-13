import { GameSessionControlsTestAPI } from '@test/builders/session-controls/game-session-controls-test-api';

describe('GameSessionControls', () => {
  let api: GameSessionControlsTestAPI;

  beforeEach(() => {
    api = new GameSessionControlsTestAPI();
  });

  it('should_end_the_game_as_quit_when_the_player_quits_from_pause', async () => {
    // Given (CU-06 A5)
    api.givenAMoveWasPlayed().givenTheGameIsPaused();

    // When
    await api.whenThePlayerQuits();

    // Then (CU-07)
    api.thenTheQuitSucceeds().thenTheGameEndsAs('quit');
  });

  it('should_not_quit_when_the_game_is_not_paused', async () => {
    // Given: a game in progress.

    // When
    await api.whenThePlayerQuits();

    // Then
    api.thenNothingHappens();
  });

  it('should_tell_the_menu_when_the_game_pauses_and_resumes', () => {
    // Given: a game in progress.

    // When
    api.whenTheGamePausesAndResumes();

    // Then: paused, then not paused.
    api.thenTheMenuWasTold(true, false);
  });

  it('should_end_the_game_as_won_when_the_player_quits_while_the_winning_move_resolves', async () => {
    // Given (D-22, D-29): the last cell is filled and the pause comes
    // mid-resolution.
    api
      .givenAOneCellGame()
      .givenTheLastMoveIsStillResolving()
      .givenTheGameIsPaused();

    // When
    await api.whenThePlayerQuits();

    // Then: the won game is not recorded as a quit.
    api.thenTheGameEndsAs('victory');
  });

  it('should_tell_the_menu_the_game_is_over_when_the_last_move_resolves', () => {
    // Given (CU-06 A1)
    api.givenAOneCellGame();

    // When
    api.whenTheLastMoveResolves();

    // Then: nothing left to pause.
    api.thenTheMenuWasTold(true);
  });

  it('should_keep_the_game_playing_when_the_pause_command_fails_unexpectedly', () => {
    // Given
    api.givenThePauseCommandFailsUnexpectedly();

    // When
    api.whenThePlayerPauses();

    // Then
    api.thenTheGameIsPlaying();
  });
});
