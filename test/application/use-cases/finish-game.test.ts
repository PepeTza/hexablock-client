import { FinishGameTestAPI } from '@test/builders/finish-game/finish-game-test-api';

describe('FinishGameUseCase', () => {
  describe('a guest finishes a game', () => {
    it('should_return_the_result_when_a_guest_finishes_a_game', async () => {
      // Given
      const api = new FinishGameTestAPI();

      // When
      await api.whenTheGameFinishes();

      // Then
      api
        .thenTheResultShowsTheFinishedGame()
        .thenItIsANewRecord()
        .thenTheResultIsMarkedSaved();
    });

    it('should_save_the_new_progress_when_a_guest_finishes_a_game', async () => {
      // Given
      const api = new FinishGameTestAPI();

      // When
      await api.whenTheGameFinishes();

      // Then
      api.thenTheNewProgressIsSaved();
    });

    it('should_queue_nothing_when_a_guest_finishes_a_game', async () => {
      // Given
      const api = new FinishGameTestAPI();

      // When
      await api.whenTheGameFinishes();

      // Then
      api.thenNothingIsQueued();
    });

    it('should_publish_game_finished_with_its_data_when_a_guest_finishes_a_game', async () => {
      // Given
      const api = new FinishGameTestAPI();

      // When
      await api.whenTheGameFinishes();

      // Then
      api.thenGameFinishedIsPublished();
    });

    it('should_queue_nothing_when_the_session_is_expired', async () => {
      // Given (CU-07 A2, CU-11 A5)
      const api = new FinishGameTestAPI().givenAnExpiredSession();

      // When
      await api.whenTheGameFinishes();

      // Then
      api.thenNothingIsQueued();
    });
  });

  describe('a logged-in player finishes a game', () => {
    it('should_queue_progress_sync_and_score_submission_when_the_player_has_a_session', async () => {
      // Given
      const api = new FinishGameTestAPI().givenALoggedInPlayer();

      // When
      await api.whenTheGameFinishes();

      // Then
      api.thenTheProgressIsQueuedForSync().thenTheScoreIsQueuedForSubmission();
    });
  });

  describe('the progress does not change (CU-07 A1)', () => {
    it('should_save_and_queue_nothing_when_the_progress_did_not_change', async () => {
      // Given
      const api = new FinishGameTestAPI()
        .givenALoggedInPlayer()
        .givenNothingChanges();

      // When
      await api.whenTheGameFinishes();

      // Then
      api
        .thenNothingIsSaved()
        .thenNothingIsQueued()
        .thenTheResultIsMarkedSaved();
    });

    it('should_publish_game_finished_with_reason_quit_when_the_player_quits', async () => {
      // Given: a quit never improves the progress.
      const api = new FinishGameTestAPI()
        .givenThePlayerQuit()
        .givenNothingChanges();

      // When
      await api.whenTheGameFinishes();

      // Then
      api.thenGameFinishedIsPublished();
    });
  });

  describe('a level with stars is won', () => {
    it('should_return_stars_and_the_next_level_when_a_level_is_won', async () => {
      // Given
      const api = new FinishGameTestAPI().givenTheLevelWasWonWithStars(3);

      // When
      await api.whenTheGameFinishes();

      // Then
      api.thenTheResultShowsStars(3).thenTheNextLevelIsUnlocked();
    });

    it('should_publish_level_completed_with_stars_when_a_level_is_won', async () => {
      // Given
      const api = new FinishGameTestAPI().givenTheLevelWasWonWithStars(3);

      // When
      await api.whenTheGameFinishes();

      // Then
      api.thenLevelCompletedIsPublishedWithStars(3);
    });
  });

  describe('next level from the catalog', () => {
    it.each([
      ['lower', 900, 500],
      ['higher', 100, 500],
    ])(
      'should_offer_the_next_sort_level_without_unlocking_on_replay_with_%s_score',
      async (_label, best, score) => {
        // Given
        const api = new FinishGameTestAPI()
          .givenASortLevelWasWon()
          .givenAReplayWithBestScore(best, score);

        // When
        await api.whenTheGameFinishes();

        // Then
        api.thenTheNextLevelIsOffered().thenNoLevelIsUnlocked();
      },
    );

    it('should_offer_the_unstarted_fit_level_after_winning_a_fit_level', async () => {
      // Given
      const api = new FinishGameTestAPI().givenAFitLevelWasWonWithAScoreOf(500);

      // When
      await api.whenTheGameFinishes();

      // Then
      api.thenTheNextLevelIsOffered().thenTheNextLevelIsUnlocked();
    });

    it('should_offer_the_next_level_when_replaying_a_completed_fit_level', async () => {
      // Given
      const api = new FinishGameTestAPI()
        .givenAFitLevelWasWonWithAScoreOf(500)
        .givenAReplayWithBestScore(900, 500);

      // When
      await api.whenTheGameFinishes();

      // Then
      api.thenTheNextLevelIsOffered().thenNoLevelIsUnlocked();
    });

    it('should_offer_no_next_level_at_the_end_of_the_catalog', async () => {
      // Given
      const api = new FinishGameTestAPI()
        .givenASortLevelWasWon()
        .givenTheLastLevel();

      // When
      await api.whenTheGameFinishes();

      // Then
      api.thenNoNextLevelIsOffered().thenNoLevelIsUnlocked();
    });

    it('should_offer_no_next_level_when_the_player_quits_a_level', async () => {
      // Given
      const api = new FinishGameTestAPI().givenALevelWasQuit();

      // When
      await api.whenTheGameFinishes();

      // Then
      api.thenNoNextLevelIsOffered().thenNoLevelIsUnlocked();
    });

    it('should_fall_back_to_no_next_level_and_warn_when_loading_levels_fails', async () => {
      // Given
      const api = new FinishGameTestAPI()
        .givenASortLevelWasWon()
        .givenLoadingLevelsFails();

      // When
      await api.whenTheGameFinishes();

      // Then
      api
        .thenNoNextLevelIsOffered()
        .thenNoLevelIsUnlocked()
        .thenItWarnsThatLoadingNextLevelFailed();
    });
  });

  describe('a Hexa Sort level ends', () => {
    it('should_unlock_the_next_level_without_stars_when_a_sort_level_is_won', async () => {
      // Given
      const api = new FinishGameTestAPI().givenASortLevelWasWon();

      // When
      await api.whenTheGameFinishes();

      // Then
      api
        .thenTheResultShowsTheFinishedGame()
        .thenItIsANewRecord()
        .thenTheResultHasNoStars()
        .thenTheNextLevelIsUnlocked()
        .thenTheResultIsMarkedSaved();
    });

    it('should_save_the_level_and_queue_its_score_when_a_sort_level_is_won', async () => {
      // Given
      const api = new FinishGameTestAPI()
        .givenALoggedInPlayer()
        .givenASortLevelWasWon();

      // When
      await api.whenTheGameFinishes();

      // Then
      api.thenTheLevelIsSavedAsCompleted().thenTheScoreIsQueuedForSubmission();
    });

    it('should_publish_level_completed_without_stars_when_a_sort_level_is_won', async () => {
      // Given
      const api = new FinishGameTestAPI().givenASortLevelWasWon();

      // When
      await api.whenTheGameFinishes();

      // Then
      api.thenLevelCompletedIsPublishedWithoutStars();
    });

    it('should_save_and_unlock_nothing_when_a_sort_level_is_lost', async () => {
      // Given
      const api = new FinishGameTestAPI()
        .givenALoggedInPlayer()
        .givenASortLevelWasLost();

      // When
      await api.whenTheGameFinishes();

      // Then
      api
        .thenTheResultShowsTheFinishedGame()
        .thenNoNextLevelIsOffered()
        .thenNoLevelIsUnlocked()
        .thenNothingIsSaved()
        .thenNothingIsQueued();
    });

    it('should_publish_game_finished_when_a_sort_level_is_lost', async () => {
      // Given
      const api = new FinishGameTestAPI().givenASortLevelWasLost();

      // When
      await api.whenTheGameFinishes();

      // Then
      api.thenGameFinishedIsPublished();
    });
  });

  describe('a Hexa Fit level is won', () => {
    it('should_save_three_stars_and_unlock_the_next_level_when_the_fit_score_reaches_three_stars', async () => {
      // Given
      const api = new FinishGameTestAPI().givenAFitLevelWasWonWithAScoreOf(800);

      // When
      await api.whenTheGameFinishes();

      // Then
      api
        .thenTheResultShowsStars(3)
        .thenTheNextLevelIsUnlocked()
        .thenTheLevelIsSavedAsCompletedWithStars(3)
        .thenTheResultIsMarkedSaved();
    });
  });

  describe('a Hexa Lines game ends', () => {
    it('should_save_the_new_high_score_when_a_lines_game_beats_it', async () => {
      // Given
      const api = new FinishGameTestAPI()
        .givenTheSavedHighScoreIs(51)
        .givenALinesGameEndedWithAScoreOf(52);

      // When
      await api.whenTheGameFinishes();

      // Then
      api.thenItIsANewRecord().thenTheNewHighScoreIsSaved();
    });

    it('should_save_nothing_when_a_lines_game_does_not_beat_the_high_score', async () => {
      // Given
      const api = new FinishGameTestAPI()
        .givenTheSavedHighScoreIs(52)
        .givenALinesGameEndedWithAScoreOf(51);

      // When
      await api.whenTheGameFinishes();

      // Then
      api.thenItIsNotANewRecord().thenNothingIsSaved();
    });
  });

  describe('a step fails but the result is still shown (CU-07 A3)', () => {
    it('should_return_the_result_marked_unsaved_and_warn_when_reading_progress_fails', async () => {
      // Given
      const api = new FinishGameTestAPI().givenReadingProgressFails();

      // When
      await api.whenTheGameFinishes();

      // Then
      api
        .thenTheResultShowsTheFinishedGame()
        .thenItIsNotANewRecord()
        .thenNoLevelIsUnlocked()
        .thenTheResultIsMarkedUnsaved()
        .thenItWarnsThatReadingProgressFailed();
    });

    it('should_save_nothing_and_queue_no_progress_sync_when_reading_progress_fails', async () => {
      // Given
      const api = new FinishGameTestAPI()
        .givenALoggedInPlayer()
        .givenReadingProgressFails();

      // When
      await api.whenTheGameFinishes();

      // Then
      api.thenNothingIsSaved().thenTheProgressIsNotQueuedForSync();
    });

    it('should_still_queue_the_score_and_publish_the_end_event_when_reading_progress_fails', async () => {
      // Given
      const api = new FinishGameTestAPI()
        .givenALoggedInPlayer()
        .givenReadingProgressFails();

      // When
      await api.whenTheGameFinishes();

      // Then
      api.thenTheScoreIsQueuedForSubmission().thenGameFinishedIsPublished();
    });

    it('should_preserve_fit_stars_without_unlocking_the_next_level_when_reading_progress_fails', async () => {
      // Given
      const api = new FinishGameTestAPI()
        .givenALoggedInPlayer()
        .givenAFitLevelWasWonWithAScoreOf(800)
        .givenReadingProgressFails();

      // When
      await api.whenTheGameFinishes();

      // Then
      api
        .thenTheResultShowsStars(3)
        .thenNoLevelIsUnlocked()
        .thenTheResultIsMarkedUnsaved()
        .thenNothingIsSaved()
        .thenTheProgressIsNotQueuedForSync()
        .thenTheScoreIsQueuedForSubmission()
        .thenLevelCompletedIsPublishedWithStars(3);
    });

    it('should_skip_score_queue_and_end_event_when_retrying_local_save', async () => {
      // Given
      const api = new FinishGameTestAPI()
        .givenALoggedInPlayer()
        .givenRetryingLocalSave();

      // When
      await api.whenTheGameFinishes();

      // Then: saves and queues progress sync without duplicating score or end event.
      api
        .thenTheResultIsMarkedSaved()
        .thenTheNewProgressIsSaved()
        .thenTheProgressIsQueuedForSync()
        .thenNoScoreIsQueued()
        .thenNoEndEventIsPublished();
    });

    it('should_still_return_the_result_marked_unsaved_when_saving_fails', async () => {
      // Given
      const api = new FinishGameTestAPI().givenSavingFails();

      // When
      await api.whenTheGameFinishes();

      // Then
      api.thenTheResultShowsTheFinishedGame().thenTheResultIsMarkedUnsaved();
    });

    it('should_warn_when_saving_progress_fails', async () => {
      // Given
      const api = new FinishGameTestAPI().givenSavingFails();

      // When
      await api.whenTheGameFinishes();

      // Then
      api.thenItWarnsThatSavingFailed();
    });

    it('should_queue_the_score_but_not_the_sync_when_saving_fails', async () => {
      // Given
      const api = new FinishGameTestAPI()
        .givenALoggedInPlayer()
        .givenSavingFails();

      // When
      await api.whenTheGameFinishes();

      // Then
      api
        .thenTheScoreIsQueuedForSubmission()
        .thenTheProgressIsNotQueuedForSync();
    });

    it('should_treat_the_player_as_a_guest_and_warn_when_the_session_check_fails', async () => {
      // Given
      const api = new FinishGameTestAPI().givenTheSessionCheckFails();

      // When
      await api.whenTheGameFinishes();

      // Then
      api
        .thenTheResultShowsTheFinishedGame()
        .thenTheResultIsMarkedSaved()
        .thenNothingIsQueued()
        .thenItWarnsThatTheSessionCheckFailed()
        .thenGameFinishedIsPublished();
    });

    it('should_still_queue_the_score_and_warn_when_queueing_the_sync_fails', async () => {
      // Given
      const api = new FinishGameTestAPI()
        .givenALoggedInPlayer()
        .givenQueueingTheSyncFails();

      // When
      await api.whenTheGameFinishes();

      // Then
      api
        .thenTheResultShowsTheFinishedGame()
        .thenTheScoreIsQueuedForSubmission()
        .thenItWarnsThatQueueingTheSyncFailed();
    });

    it('should_still_queue_the_sync_and_warn_when_queueing_the_score_fails', async () => {
      // Given
      const api = new FinishGameTestAPI()
        .givenALoggedInPlayer()
        .givenQueueingTheScoreFails();

      // When
      await api.whenTheGameFinishes();

      // Then
      api
        .thenTheResultShowsTheFinishedGame()
        .thenTheProgressIsQueuedForSync()
        .thenItWarnsThatQueueingTheScoreFailed()
        .thenGameFinishedIsPublished();
    });
  });
});
