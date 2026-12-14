import { GameResultTestAPI } from '@test/builders/game-result/game-result-test-api';

describe('GameResultPresenter', () => {
  let api: GameResultTestAPI;

  beforeEach(() => {
    api = new GameResultTestAPI();
  });

  describe('outcome', () => {
    it('should_show_a_victory_title_and_the_score_when_the_game_is_won', () => {
      // Given
      api
        .givenTheGameWasWon()
        .givenTheVariantName('Hexa Merge')
        .givenAScoreOf(2048);

      // When
      api.whenTheResultIsPresented();

      // Then
      api
        .thenItIsAVictoryTitled('Victory!')
        .thenTheVariantNameIs('Hexa Merge')
        .thenTheScoreReads('Score: 2048');
    });

    it('should_show_a_defeat_title_when_the_game_is_lost', () => {
      // Given
      api.givenTheGameWasLost();

      // When
      api.whenTheResultIsPresented();

      // Then
      api.thenItIsADefeatTitled('Defeat');
    });
  });

  describe('record', () => {
    it('should_announce_a_new_record_when_the_result_is_a_new_record', () => {
      // Given
      api.givenANewRecord();

      // When
      api.whenTheResultIsPresented();

      // Then
      api.thenTheRecordReads('New record!');
    });

    it('should_announce_no_record_when_the_result_is_not_a_new_record', () => {
      // Given
      api.givenTheGameWasWon();

      // When
      api.whenTheResultIsPresented();

      // Then
      api.thenNoRecordIsAnnounced();
    });
  });

  describe('stars', () => {
    it('should_show_the_stars_out_of_the_maximum_when_the_level_awards_stars', () => {
      // Given
      api.givenStars(2);

      // When
      api.whenTheResultIsPresented();

      // Then
      api.thenTheStarsRead('Stars: 2 / 3');
    });

    it('should_show_no_stars_when_the_game_awards_none', () => {
      // Given
      api.givenTheGameWasWon();

      // When
      api.whenTheResultIsPresented();

      // Then
      api.thenNoStarsAreShown();
    });
  });

  describe('seed', () => {
    it('should_show_the_seed_when_the_game_has_one', () => {
      // Given
      api.givenTheSeed(777);

      // When
      api.whenTheResultIsPresented();

      // Then
      api.thenTheSeedReads('Seed: 777');
    });

    it('should_hide_the_seed_when_the_game_has_none', () => {
      // Given
      api.givenTheGameWasWon();

      // When
      api.whenTheResultIsPresented();

      // Then
      api.thenNoSeedIsShown();
    });
  });

  describe('next level', () => {
    it('should_offer_the_next_level_when_a_victory_unlocks_one', () => {
      // Given
      api.givenTheGameWasWon().givenTheUnlockedLevel('fit-02');

      // When
      api.whenTheResultIsPresented();

      // Then
      api.thenTheNextLevelIs('fit-02');
    });

    it('should_offer_the_next_level_when_replaying_a_completed_level', () => {
      // Given
      api
        .givenTheGameWasWon()
        .givenTheVariantName('Hexa Fit')
        .givenTheLevel('hexa-fit', 'fit-01')
        .givenStars(3)
        .givenTheNextLevel('fit-02');

      // When
      api.whenTheResultIsPresented();

      // Then
      api.thenTheNextLevelIs('fit-02');
    });

    it('should_offer_no_next_level_when_the_game_is_lost_even_if_one_was_unlocked', () => {
      // Given
      api
        .givenTheGameWasLost()
        .givenTheUnlockedLevel('fit-02')
        .givenTheNextLevel('fit-02');

      // When
      api.whenTheResultIsPresented();

      // Then
      api.thenNoNextLevelIsOffered();
    });

    it('should_not_fall_back_to_unlocked_level_when_next_level_is_null', () => {
      // Given
      api
        .givenTheGameWasWon()
        .givenTheUnlockedLevel('fit-02')
        .givenTheNextLevel(null);

      // When
      api.whenTheResultIsPresented();

      // Then
      api.thenNoNextLevelIsOffered();
    });
  });

  describe('save warning', () => {
    it('should_warn_when_the_progress_could_not_be_saved', () => {
      // Given
      api.givenSavingFailed();

      // When
      api.whenTheResultIsPresented();

      // Then
      api.thenTheWarningReads('Progress could not be saved on this device.');
    });

    it('should_show_no_warning_when_the_progress_was_saved', () => {
      // Given
      api.givenTheGameWasWon();

      // When
      api.whenTheResultIsPresented();

      // Then
      api.thenNoWarningIsShown();
    });
  });
});
