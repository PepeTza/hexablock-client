import { UpdateAudioSettingsTestAPI } from '@test/builders/audio-settings/audio-settings-test-api';

describe('UpdateAudioSettingsUseCase', () => {
  let api: UpdateAudioSettingsTestAPI;

  beforeEach(() => {
    api = new UpdateAudioSettingsTestAPI();
  });

  it('should_save_apply_and_announce_the_settings_when_the_player_changes_them', async () => {
    // Given (CU-09 step 3, HU05)
    api.givenTheDefaultSettingsAreStored();

    // When
    await api.whenThePlayerTurnsOffTheSoundEffectsAndTheMusic();

    // Then
    api.thenTheChangeIsSavedAppliedAndAnnounced();
  });

  it('should_neither_apply_nor_announce_the_change_when_saving_fails', async () => {
    // Given
    api.givenSavingFails();

    // When
    await api.whenThePlayerTurnsOffTheSoundEffectsAndTheMusic();

    // Then
    api.thenItFailsWith('disk full').thenNothingChanges();
  });

  it.each([
    [0, 100],
    [100, 0],
  ])(
    'should_save_the_volumes_as_given_when_music_is_%s_and_effects_%s',
    async (music, effects) => {
      // Given (RF-18): both ends of the range are allowed.
      api.givenTheDefaultSettingsAreStored();

      // When
      await api.whenThePlayerSetsTheVolumes(music, effects);

      // Then
      api.thenTheChangeIsSavedAppliedAndAnnounced();
    },
  );

  it.each([-1, 50.5, 101])(
    'should_refuse_the_music_volume_when_it_is_%s',
    async (volume) => {
      // Given
      api.givenTheDefaultSettingsAreStored();

      // When
      await api.whenThePlayerSetsTheMusicVolumeTo(volume);

      // Then
      api.thenTheVolumeIsRefused().thenNothingChanges();
    },
  );

  it.each([-1, 50.5, 101])(
    'should_refuse_the_effects_volume_when_it_is_%s',
    async (volume) => {
      // Given
      api.givenTheDefaultSettingsAreStored();

      // When
      await api.whenThePlayerSetsTheEffectsVolumeTo(volume);

      // Then
      api.thenTheVolumeIsRefused().thenNothingChanges();
    },
  );
});
