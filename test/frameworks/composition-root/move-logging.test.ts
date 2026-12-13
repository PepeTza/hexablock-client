import type { GameId } from '@domain/progress/player-progress';
import { AppMoveLoggingTestAPI } from '@test/builders/app-wiring/app-move-logging-test-api';

describe('the wired move use cases', () => {
  let api: AppMoveLoggingTestAPI;

  beforeEach(() => {
    api = new AppMoveLoggingTestAPI();
  });

  afterEach(() => {
    api.close();
  });

  it.each<
    readonly [
      string,
      (
        | 'whenALinesMoveIsPlayed'
        | 'whenAMergeMoveIsPlayed'
        | 'whenAFitMoveIsPlayed'
        | 'whenASortMoveIsPlayed'
      ),
      GameId,
    ]
  >([
    ['Hexa Lines', 'whenALinesMoveIsPlayed', 'hexa-lines'],
    ['Hexa Merge', 'whenAMergeMoveIsPlayed', 'hexa-merge'],
    ['Hexa Fit', 'whenAFitMoveIsPlayed', 'hexa-fit'],
    ['Hexa Sort', 'whenASortMoveIsPlayed', 'hexa-sort'],
  ])(
    'should_log_ApplyMove_with_the_game_when_a_move_is_played_in_%s',
    (_variant, play, gameId) => {
      // Given a new app
      // When
      api[play]();

      // Then
      api.thenTheLogShows('ApplyMove', gameId);
    },
  );

  it('should_log_UndoMove_with_the_game_when_a_merge_move_is_undone', () => {
    // Given a new app
    // When
    api.whenAMergeMoveIsUndone();

    // Then
    api.thenTheLogShows('UndoMove', 'hexa-merge');
  });

  it('should_log_UndoMove_with_the_game_when_a_fit_move_is_undone', () => {
    // Given a new app
    // When
    api.whenAFitMoveIsUndone();

    // Then
    api.thenTheLogShows('UndoMove', 'hexa-fit');
  });

  it('should_log_RedoMove_with_the_game_when_a_fit_move_is_redone', () => {
    // Given a new app
    // When
    api.whenAFitMoveIsRedone();

    // Then
    api.thenTheLogShows('RedoMove', 'hexa-fit');
  });

  it('should_not_log_UndoMove_when_a_move_is_only_played', () => {
    // Given a new app
    // When
    api.whenAMergeMoveIsPlayed();

    // Then
    api.thenTheLogHasNothingFor('UndoMove');
  });

  it.each<
    readonly [
      string,
      'whenALinesGameIsPausedAndResumed' | 'whenASortGameIsPausedAndResumed',
      GameId,
    ]
  >([
    ['Hexa Lines', 'whenALinesGameIsPausedAndResumed', 'hexa-lines'],
    ['Hexa Sort', 'whenASortGameIsPausedAndResumed', 'hexa-sort'],
  ])(
    'should_log_PauseGame_with_the_game_and_the_action_when_the_pause_menu_pauses_and_resumes_%s',
    (_variant, act, gameId) => {
      // Given a new app

      // When
      api[act]();

      // Then
      api.thenTheLogShowsTheActions('PauseGame', gameId, 'pause', 'resume');
    },
  );
});
