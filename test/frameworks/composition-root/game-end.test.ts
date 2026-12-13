import { AppGameEndTestAPI } from '@test/builders/app-wiring/app-game-end-test-api';

describe('the end of a game in the composition root', () => {
  let end: AppGameEndTestAPI;

  beforeEach(() => {
    end = new AppGameEndTestAPI();
  });

  afterEach(() => {
    end.close();
  });

  it('should_log_the_result_once_when_two_listeners_wait_for_the_end_of_a_lines_game', async () => {
    // Given a Hexa Lines game played until no piece fits

    // When
    await end.whenALinesGameEndsWithTwoListeners();

    // Then
    end.thenTheGameFinishedWithAResult().thenTheEndWasLoggedOnce();
  });

  it('should_save_a_new_record_without_a_result_when_a_lines_game_is_quit_from_pause', async () => {
    // Given a few pieces placed, then the pause menu

    // When
    await end.whenALinesGameIsQuitFromPause();

    // Then
    await end.thenTheScoreIsSavedAsTheRecordWithoutAResult('hexa-lines');
  });

  it('should_save_a_new_record_without_a_result_when_a_merge_game_is_quit_from_pause', async () => {
    // Given a merge that scored, then the pause menu

    // When
    await end.whenAMergeGameIsQuitFromPause();

    // Then
    await end.thenTheScoreIsSavedAsTheRecordWithoutAResult('hexa-merge');
  });

  it('should_keep_the_progress_when_a_sort_level_is_quit_from_pause', async () => {
    // Given a Sort level started, then the pause menu

    // When
    await end.whenASortLevelIsQuitFromPause();

    // Then
    await end.thenTheSavedProgressIsTheSameAsBefore('hexa-sort');
  });
});
