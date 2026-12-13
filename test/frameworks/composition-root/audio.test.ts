import { AppAudioTestAPI } from '@test/builders/app-wiring/app-audio-test-api';

describe('the audio of the composition root', () => {
  let audio: AppAudioTestAPI;

  beforeEach(() => {
    audio = new AppAudioTestAPI();
  });

  afterEach(() => {
    audio.close();
  });

  it('should_load_persisted_audio_settings_and_apply_them_when_the_app_opens', async () => {
    // Given
    audio.givenThePlayerMutedMusicInAnEarlierLaunch();

    // When
    await audio.whenTheAppLoadsTheAudioSettings();

    // Then
    audio.thenMusicIsOffAndSoundEffectsOn();
  });

  it('should_play_move_and_outcome_effects_when_a_lines_game_plays_and_finishes', async () => {
    // Given the audio settings the app starts with

    // When
    await audio.whenALinesGamePlaysAndFinishes();

    // Then
    audio.thenOnlyMoveEffectsPlayedAndTheDefeatCameLast();
  });

  it('should_apply_both_sounds_on_when_the_stored_audio_settings_are_corrupt', async () => {
    // Given
    audio.givenTheStoredAudioSettingsAreCorrupt();

    // When
    await audio.whenTheAppLoadsTheAudioSettings();

    // Then
    audio.thenBothSoundsAreOn();
  });

  it('should_apply_the_previewed_music_volume_to_the_player_when_the_player_drags_the_slider', () => {
    // Given the audio settings the app starts with

    // When
    audio.whenThePlayerDragsTheMusicVolumeTo(60);

    // Then
    audio.thenTheAudioPlayerPlaysTheMusicAt(60);
  });

  it('should_play_no_placement_sound_when_a_fit_piece_is_rotated', async () => {
    // Given the audio settings the app starts with

    // When
    await audio.whenAFitPieceIsRotated();

    // Then
    audio.thenNoPlacementSoundPlayed();
  });

  it('should_play_the_fit_placement_sound_when_a_fit_piece_is_placed', async () => {
    // Given the audio settings the app starts with

    // When
    await audio.whenAFitPieceIsPlaced();

    // Then
    audio.thenTheFitPlacementSoundPlayedTimes(1);
  });

  it('should_play_the_fit_placement_sound_when_a_placed_fit_piece_is_moved', async () => {
    // Given the audio settings the app starts with

    // When
    await audio.whenAFitPieceIsPlaced(true);

    // Then
    audio.thenTheFitPlacementSoundPlayedTimes(2);
  });
});
