import {
  AudioSettingsStoreTestAPI,
  HapticsSettingStoreTestAPI,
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

  it('should_fill_default_volumes_when_stored_settings_have_only_toggles', async () => {
    // Given
    api.givenOnlyTogglesAreStored();

    // When
    await api.whenTheAudioSettingsAreLoaded();

    // Then
    api.thenDefaultVolumesAreFilled();
  });

  it.each([
    ['music_volume', ' '],
    ['music_volume', '0x10'],
    ['music_volume', '101'],
    ['effects_volume', '-1'],
  ])(
    'should_throw_when_a_stored_volume_is_corrupt (%s=%s)',
    async (key, rawValue) => {
      // Given
      api.givenACorruptVolumeSetting(key, rawValue);

      // When
      await api.whenTheAudioSettingsAreLoaded();

      // Then
      api.thenItFailsNaming(`Corrupt local data in setting "${key}"`);
    },
  );
});

describe('SqliteHapticsSettingStore', () => {
  let api: HapticsSettingStoreTestAPI;

  beforeEach(() => {
    api = new HapticsSettingStoreTestAPI();
  });

  it('should_return_null_when_no_haptics_setting_is_stored', async () => {
    // Given: empty settings table.

    // When
    await api.whenTheHapticsSettingIsLoaded();

    // Then
    api.thenNoHapticsSettingIsStored();
  });

  it('should_keep_placement_haptics_across_reopens_when_saved', async () => {
    // Given
    api
      .givenThePlayerSavedPlacementHaptics(false)
      .givenTheAppIsClosedAndOpenedAgain();

    // When
    await api.whenTheHapticsSettingIsLoaded();

    // Then
    api.thenTheLoadedHapticsSettingIs(false);
  });

  it('should_throw_when_a_stored_haptics_value_is_corrupt', async () => {
    // Given
    api.givenAStoredHapticsSettingIsCorrupt();

    // When
    await api.whenTheHapticsSettingIsLoaded();

    // Then
    api.thenItFailsNaming('Corrupt local data in setting "placement_haptics"');
  });
});
