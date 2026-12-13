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
});
