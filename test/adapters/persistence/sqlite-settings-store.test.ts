import {
  AudioSettingsStoreTestAPI,
  LanguageSettingStoreTestAPI,
} from '@test/builders/local-database/settings-store-test-apis';

describe('SqliteSettingsStore', () => {
  let api: LanguageSettingStoreTestAPI;

  beforeEach(() => {
    api = new LanguageSettingStoreTestAPI();
  });

  it('should_return_null_when_no_language_was_chosen', async () => {
    // Given (CU-09): the first launch.

    // When
    await api.whenTheLanguageIsLoaded();

    // Then
    api.thenNoLanguageIsStored();
  });

  it('should_keep_the_last_chosen_language_when_the_database_is_opened_again', async () => {
    // Given (RN-41)
    api
      .givenThePlayerChose('es')
      .givenThePlayerChose('en')
      .givenTheAppIsClosedAndOpenedAgain();

    // When
    await api.whenTheLanguageIsLoaded();

    // Then
    api.thenTheLanguageIs('en');
  });
});

describe('SqliteAudioSettingsStore', () => {
  let api: AudioSettingsStoreTestAPI;

  beforeEach(() => {
    api = new AudioSettingsStoreTestAPI();
  });

  it('should_return_null_when_no_audio_settings_were_saved', async () => {
    // Given (CU-09 A1): the first launch.

    // When
    await api.whenTheAudioSettingsAreLoaded();

    // Then
    api.thenNoAudioSettingsAreStored();
  });

  it('should_keep_a_zero_music_volume_when_the_database_is_opened_again', async () => {
    // Given (HU05): zero is a volume, not a missing one.
    api
      .givenThePlayerSetTheMusicVolumeTo(0)
      .givenTheAppIsClosedAndOpenedAgain();

    // When
    await api.whenTheAudioSettingsAreLoaded();

    // Then
    api.thenTheLastSavedSettingsAreLoaded();
  });

  it('should_keep_the_effects_volume_when_the_database_is_opened_again', async () => {
    // Given (HU05)
    api
      .givenThePlayerSetTheEffectsVolumeTo(60)
      .givenTheAppIsClosedAndOpenedAgain();

    // When
    await api.whenTheAudioSettingsAreLoaded();

    // Then
    api.thenTheLastSavedSettingsAreLoaded();
  });

  it('should_keep_sound_effects_and_music_toggles_when_the_database_is_opened_again', async () => {
    // Given (RN-41)
    api
      .givenThePlayerTurnedOffTheSoundEffects()
      .givenThePlayerTurnedOffTheMusic()
      .givenTheAppIsClosedAndOpenedAgain();

    // When
    await api.whenTheAudioSettingsAreLoaded();

    // Then
    api.thenTheLastSavedSettingsAreLoaded();
  });

  it('should_throw_when_a_stored_audio_setting_is_corrupt', async () => {
    // Given
    api.givenAStoredAudioSettingIsCorrupt();

    // When
    await api.whenTheAudioSettingsAreLoaded();

    // Then
    api.thenItFailsNaming('Corrupt local data in setting "sound_effects"');
  });
});
