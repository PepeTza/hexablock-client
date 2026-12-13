import { PlayerProgressMother } from '@test/builders/player-progress/player-progress-mother';
import { AppGameSessionTestAPI } from '@test/builders/app-wiring/app-game-session-test-api';

describe('a game on screen in the composition root', () => {
  let session: AppGameSessionTestAPI;

  beforeEach(() => {
    session = new AppGameSessionTestAPI();
  });

  afterEach(() => {
    session.close();
  });

  it('should_pause_the_game_on_screen_when_the_app_goes_to_the_background', async () => {
    // Given the app watching the game on screen

    // When
    await session.whenTheAppGoesToTheBackgroundAndBack();

    // Then (RN-07, CU-06 A3)
    session.thenTheGameIsPaused();
  });

  it('should_not_pause_the_game_when_the_app_cannot_watch_the_background', async () => {
    // Given
    session.givenTheAppCannotWatchTheBackground();

    // When
    await session.whenTheAppGoesToTheBackgroundAndBack();

    // Then
    session.thenTheGameIsNotPaused();
  });

  it('should_log_the_event_type_when_a_wired_game_listener_throws', async () => {
    // Given
    session.givenAGameListenerFailsOnEveryEvent();

    // When
    await session.whenTwoLinesMovesArePlayed();

    // Then
    session.thenTheFailedListenerWasLoggedWithTheEventType('MoveApplied');
  });

  it('should_keep_a_lines_game_playable_when_a_wired_game_listener_throws', async () => {
    // Given
    session.givenAGameListenerFailsOnEveryEvent();

    // When
    await session.whenTwoLinesMovesArePlayed();

    // Then
    session.thenBothMovesWereApplied();
  });

  it('should_keep_a_sort_level_playable_when_a_wired_game_listener_throws', async () => {
    // Given
    session.givenAGameListenerFailsOnEveryEvent();

    // When
    await session.whenTwoSortPlacementsArePlayed();

    // Then
    session.thenBothSortPlacementsWerePlaced();
  });

  it('should_keep_a_fit_level_playable_when_a_wired_game_listener_throws', async () => {
    // Given
    session.givenAGameListenerFailsOnEveryEvent();

    // When
    await session.whenAFitPieceIsPlacedAndRemoved();

    // Then
    session.thenTheFitPlacementAndRemovalWereApplied();
  });

  it('should_load_the_saved_high_score_when_the_menu_asks_for_it', async () => {
    // Given
    session.givenProgressSavedBefore(
      PlayerProgressMother.aPlayerProgress({ gameId: 'hexa-lines' }),
    );

    // When
    await session.whenTheHighScoreIsLoaded();

    // Then
    session.thenTheHighScoreIsTheSavedOne();
  });

  it('should_load_no_high_score_when_the_saved_one_is_corrupt', async () => {
    // Given
    session.givenTheSavedHighScoreIsCorrupt();

    // When
    await session.whenTheHighScoreIsLoaded();

    // Then
    session.thenThereIsNoHighScore();
  });

  it('should_start_merge_on_the_cached_radius_when_one_is_cached', async () => {
    // Given
    session.givenAMergeRadiusIsCached();

    // When
    await session.whenAMergeGameStarts();

    // Then
    session.thenTheBoardHasTheCachedRadius();
  });

  it('should_start_merge_on_the_default_radius_when_nothing_is_cached', async () => {
    // Given the refresh never reached the server

    // When
    await session.whenAMergeGameStarts();

    // Then
    session.thenTheBoardIsTheDefaultOne();
  });

  it('should_start_merge_on_the_default_radius_when_the_cache_fails', async () => {
    // Given
    session.givenTheCachedMergeRadiusIsCorrupt();

    // When
    await session.whenAMergeGameStarts();

    // Then
    session.thenTheBoardIsTheDefaultOne();
  });
});
