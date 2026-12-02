import { LoadAudioSettingsUseCase } from '@application/use-cases/load-audio-settings';
import { DEFAULT_AUDIO_SETTINGS } from '@domain/settings/audio-settings';
import {
  anAudioSettings,
  FakeAudioPlayer,
  FakeAudioSettingsStore,
} from '@test/builders/audio-test-builder';

describe('LoadAudioSettingsUseCase', () => {
  it('should_apply_default_audio_settings_when_nothing_was_stored', async () => {
    // Arrange
    const settings = new FakeAudioSettingsStore(null);
    const audio = new FakeAudioPlayer();

    // Act
    const outcome = await new LoadAudioSettingsUseCase({
      settings,
      audio,
    }).execute();

    // Assert
    expect(outcome.isRight() && outcome.value).toEqual(DEFAULT_AUDIO_SETTINGS);
    expect(audio.applied).toEqual([DEFAULT_AUDIO_SETTINGS]);
  });

  it('should_apply_stored_audio_settings_when_previously_saved', async () => {
    // Arrange
    const saved = anAudioSettings({
      soundEffectsEnabled: false,
      musicEnabled: true,
    });
    const settings = new FakeAudioSettingsStore(saved);
    const audio = new FakeAudioPlayer();

    // Act
    const outcome = await new LoadAudioSettingsUseCase({
      settings,
      audio,
    }).execute();

    // Assert
    expect(outcome.isRight() && outcome.value).toEqual(saved);
    expect(audio.applied).toEqual([saved]);
  });
});
