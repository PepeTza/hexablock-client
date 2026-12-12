import { LoadAudioSettingsTestAPI } from '@test/builders/audio-settings/audio-settings-test-api';

describe('LoadAudioSettingsUseCase', () => {
  let api: LoadAudioSettingsTestAPI;

  beforeEach(() => {
    api = new LoadAudioSettingsTestAPI();
  });

  it('should_apply_the_default_audio_settings_when_nothing_was_stored', async () => {
    // Given (CU-09 A1)
    api.givenNothingWasStored();

    // When
    await api.whenTheAudioSettingsAreLoaded();

    // Then
    api.thenTheDefaultSettingsAreApplied();
  });

  it('should_apply_the_stored_audio_settings_when_the_player_saved_some', async () => {
    // Given
    api.givenThePlayerTurnedOffTheSoundEffects();

    // When
    await api.whenTheAudioSettingsAreLoaded();

    // Then
    api.thenTheStoredSettingsAreApplied();
  });
});
