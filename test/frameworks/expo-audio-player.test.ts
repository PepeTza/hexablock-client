import { ExpoAudioPlayerTestAPI } from '@test/builders/native-audio/expo-audio-player-test-api';

describe('ExpoAudioPlayer', () => {
  it('should_reuse_a_deferred_player_at_the_selected_volume', async () => {
    const api = new ExpoAudioPlayerTestAPI().givenTheVolumes(50, 25);
    await api.whenVictoryPlaysTwice();
    api.thenVictoryReusesOneDeferredPlayer().thenEveryPlayerWasReleased();
  });

  it('should_loop_and_play_the_music_when_music_is_enabled', async () => {
    // Given
    const api = new ExpoAudioPlayerTestAPI().givenTheDefaultSettings();

    // When
    await api.whenTheSettingsAreApplied();

    // Then
    api.thenTheMusicLoopsAndPlays();
  });

  it('should_mute_and_pause_the_music_when_music_is_turned_off', async () => {
    // Given
    const api = new ExpoAudioPlayerTestAPI()
      .givenTheDefaultSettings()
      .givenTheMusicIsLaterTurnedOff();

    // When
    await api.whenTheSettingsAreApplied();

    // Then
    api.thenTheMusicIsMutedAndPaused();
  });

  it('should_release_every_player_when_the_player_is_disposed', async () => {
    // Given
    const api = new ExpoAudioPlayerTestAPI().givenTheDefaultSettings();

    // When
    await api.whenThePlayerIsDisposed();

    // Then
    api.thenEveryPlayerWasReleased();
  });

  it('should_create_no_players_when_disposed_before_they_load', async () => {
    // Given
    const api = new ExpoAudioPlayerTestAPI().givenTheDefaultSettings();

    // When
    await api.whenTheSettingsAreAppliedAndItIsDisposedBeforeTheyLoad();

    // Then
    api.thenNoPlayerWasCreated();
  });

  it('should_stay_silent_and_release_the_players_when_creating_one_fails', async () => {
    // Given
    const api = new ExpoAudioPlayerTestAPI()
      .givenTheDefaultSettings()
      .givenCreatingAPlayerFails();

    // When
    await api.whenTheSettingsAreAppliedAndAnEffectPlays();

    // Then
    api.thenItStaysSilent().thenEveryPlayerWasReleased();
  });

  it('should_change_the_music_volume_without_starting_it_over_when_the_volume_changes', async () => {
    // Given
    const api = new ExpoAudioPlayerTestAPI()
      .givenTheDefaultSettings()
      .givenTheMusicVolumeIsLater(65);

    // When
    await api.whenTheSettingsAreApplied();

    // Then
    api.thenTheMusicVolumeIsTheChosenOne().thenTheMusicWasNotStartedAgain();
  });

  it('should_pause_the_music_without_muting_it_when_its_volume_is_zero', async () => {
    // Given
    const api = new ExpoAudioPlayerTestAPI()
      .givenTheDefaultSettings()
      .givenTheMusicVolumeIsLater(0);

    // When
    await api.whenTheSettingsAreApplied();

    // Then
    api.thenTheMusicIsPausedButNotMuted();
  });

  it('should_keep_the_music_gain_when_it_is_unmuted_on_android', async () => {
    // Given
    const api = new ExpoAudioPlayerTestAPI()
      .givenAnAndroidPhone()
      .givenTheMusicIsOffAtVolume(0)
      .givenTheMusicIsLaterTurnedOn();

    // When
    await api.whenTheSettingsAreApplied();

    // Then
    api.thenTheMusicVolumeIsTheChosenOne().thenTheMusicIsPausedButNotMuted();
  });

  it('should_adjust_the_effects_volume_when_the_music_volume_is_different', async () => {
    // Given
    const api = new ExpoAudioPlayerTestAPI().givenTheVolumes(35, 25);

    // When
    await api.whenTheSettingsAreApplied();

    // Then
    api.thenTheMusicVolumeIsTheChosenOne().thenTheEffectsVolumeIsTheChosenOne();
  });

  it('should_play_each_effect_on_its_own_player_when_sound_effects_are_enabled', async () => {
    // Given
    const api = new ExpoAudioPlayerTestAPI().givenTheDefaultSettings();

    // When
    await api.whenEveryEffectPlays();

    // Then
    api.thenEachEffectPlayedOnItsOwnPlayer();
  });

  it('should_rewind_and_play_an_effect_when_sound_effects_are_enabled', async () => {
    // Given
    const api = new ExpoAudioPlayerTestAPI().givenTheDefaultSettings();

    // When
    await api.whenAnEffectPlays();

    // Then
    api.thenTheEffectRewoundAndPlayed();
  });

  it('should_play_no_effect_when_sound_effects_are_disabled', async () => {
    // Given
    const api = new ExpoAudioPlayerTestAPI().givenOnlyTheMusicIsOn();

    // When
    await api.whenAnEffectPlays();

    // Then
    api.thenNoEffectPlayed();
  });

  it('should_play_no_effect_when_the_effects_volume_is_zero', async () => {
    // Given
    const api = new ExpoAudioPlayerTestAPI().givenTheEffectsAreOnAtVolumeZero();

    // When
    await api.whenAnEffectPlays();

    // Then
    api.thenNoEffectPlayed();
  });

  it('should_degrade_silently_when_native_audio_module_is_unavailable', async () => {
    // Given
    const api = new ExpoAudioPlayerTestAPI()
      .givenTheDefaultSettings()
      .givenNativeAudioIsUnavailable();

    // When
    await api.whenTheSettingsAreAppliedAndAnEffectPlays();

    // Then
    api.thenItStaysSilent().thenNoPlayerWasCreated();
  });
});
