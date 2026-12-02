import { UpdateAudioSettingsUseCase } from '@application/use-cases/update-audio-settings';
import { FakeEventBus } from '@test/builders/auth-test-builder';
import {
  anAudioSettings,
  FakeAudioPlayer,
  FakeAudioSettingsStore,
} from '@test/builders/audio-test-builder';

describe('UpdateAudioSettingsUseCase', () => {
  it('should_save_apply_and_announce_audio_settings_when_updated', async () => {
    // Arrange
    const settings = new FakeAudioSettingsStore(anAudioSettings());
    const audio = new FakeAudioPlayer();
    const events = new FakeEventBus();
    const next = anAudioSettings({
      soundEffectsEnabled: true,
      musicEnabled: false,
    });

    // Act
    const outcome = await new UpdateAudioSettingsUseCase({
      settings,
      audio,
      events,
    }).execute(next);

    // Assert
    expect(outcome.isRight() && outcome.value).toEqual(next);
    expect(settings.stored).toEqual(next);
    expect(audio.applied).toEqual([next]);
    expect(events.published).toEqual([
      { type: 'AudioSettingsChanged', settings: next },
    ]);
  });

  it('should_not_apply_or_announce_when_saving_fails', async () => {
    // Arrange
    const initial = anAudioSettings();
    const settings = new FakeAudioSettingsStore(initial, { failOnSave: true });
    const audio = new FakeAudioPlayer();
    const events = new FakeEventBus();

    // Act
    const action = new UpdateAudioSettingsUseCase({
      settings,
      audio,
      events,
    }).execute(anAudioSettings({ soundEffectsEnabled: false }));

    // Assert
    await expect(action).rejects.toThrow('disk full');
    expect(settings.stored).toEqual(initial);
    expect(audio.applied).toEqual([]);
    expect(events.published).toEqual([]);
  });
});
