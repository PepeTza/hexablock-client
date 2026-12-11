import { SettingsPresenter } from '@adapters/presentation/settings/settings-presenter';
import { Either } from '@application/common/either';
import { ChangeLanguageUseCase } from '@application/use-cases/change-language';
import { UpdateAudioSettingsUseCase } from '@application/use-cases/update-audio-settings';
import type { AudioSettings } from '@domain/settings/audio-settings';
import type { Language } from '@domain/settings/language';
import { FakeEventBus } from '@test/builders/auth-test-builder';
import {
  anAudioSettings,
  FakeAudioPlayer,
  FakeAudioSettingsStore,
} from '@test/builders/audio-test-builder';
import {
  englishTexts,
  FakeLanguageSettingStore,
  spanishTexts,
} from '@test/builders/language-test-builder';

function createPresenter(options?: {
  readonly texts?: ReturnType<typeof spanishTexts>;
  readonly initialAudioSettings?: AudioSettings;
  readonly audioStore?: FakeAudioSettingsStore;
  readonly audioPlayer?: FakeAudioPlayer;
}) {
  const events = new FakeEventBus();
  const audioStore = options?.audioStore ?? new FakeAudioSettingsStore();
  const audioPlayer = options?.audioPlayer ?? new FakeAudioPlayer();
  return new SettingsPresenter({
    changeLanguage: new ChangeLanguageUseCase({
      settings: new FakeLanguageSettingStore(),
      events,
    }),
    updateAudioSettings: new UpdateAudioSettingsUseCase({
      settings: audioStore,
      audio: audioPlayer,
      events,
    }),
    texts: options?.texts ?? englishTexts(),
    initialAudioSettings: options?.initialAudioSettings,
  });
}

describe('SettingsPresenter', () => {
  it('should_list_every_language_by_its_own_name_and_mark_the_current_one_when_loading', () => {
    // Arrange
    const presenter = createPresenter({ texts: spanishTexts() });

    // Act
    const viewModel = presenter.load();

    // Assert
    expect(viewModel).toEqual({
      languageTitle: 'Idioma',
      languages: [
        { language: 'es', label: 'Español', selected: true },
        { language: 'en', label: 'English', selected: false },
      ],
      audioTitle: 'Audio',
      soundEffectsLabel: 'Efectos de sonido',
      soundEffectsEnabled: true,
      musicLabel: 'Música',
      musicEnabled: true,
      musicVolume: 35,
      effectsVolume: 100,
    });
  });

  it('should_show_a_message_in_the_current_language_when_the_change_fails', async () => {
    // Arrange
    const presenter = new SettingsPresenter({
      changeLanguage: {
        execute: () =>
          Promise.resolve(Either.left<Error, Language>(new Error('disk'))),
      },
      updateAudioSettings: {
        execute: (settings) => Promise.resolve(Either.right(settings)),
      },
      texts: spanishTexts(),
    });

    // Act
    const message = await presenter.changeLanguage('en');

    // Assert
    expect(message).toBe('No se pudo guardar el idioma. Inténtalo de nuevo.');
  });

  it('should_toggle_sound_effects_and_keep_music_unchanged_when_toggled', async () => {
    // Arrange
    const audioStore = new FakeAudioSettingsStore();
    const audioPlayer = new FakeAudioPlayer();
    const presenter = createPresenter({ audioStore, audioPlayer });

    // Act
    const error = await presenter.toggleSoundEffects();

    // Assert
    expect(error).toBeNull();
    expect(presenter.audioSettings).toEqual(
      anAudioSettings({ soundEffectsEnabled: false, musicEnabled: true }),
    );
    expect(audioStore.stored).toEqual(presenter.audioSettings);
    expect(audioPlayer.applied).toEqual([presenter.audioSettings]);
  });

  it('should_toggle_music_and_keep_sound_effects_unchanged_when_toggled', async () => {
    // Arrange
    const audioStore = new FakeAudioSettingsStore();
    const audioPlayer = new FakeAudioPlayer();
    const presenter = createPresenter({ audioStore, audioPlayer });

    // Act
    const error = await presenter.toggleMusic();

    // Assert
    expect(error).toBeNull();
    expect(presenter.audioSettings).toEqual(
      anAudioSettings({ soundEffectsEnabled: true, musicEnabled: false }),
    );
    expect(presenter.load().musicEnabled).toBe(false);
    expect(presenter.load().soundEffectsEnabled).toBe(true);
  });

  it('should_keep_previous_audio_settings_and_show_localized_error_when_saving_fails', async () => {
    // Arrange
    const presenter = new SettingsPresenter({
      changeLanguage: {
        execute: () => Promise.resolve(Either.right('en')),
      },
      updateAudioSettings: {
        execute: () =>
          Promise.resolve(Either.left<Error, AudioSettings>(new Error('disk'))),
      },
      texts: spanishTexts(),
      initialAudioSettings: anAudioSettings({
        soundEffectsEnabled: true,
        musicEnabled: false,
      }),
    });

    // Act
    const message = await presenter.toggleSoundEffects();

    // Assert
    expect(message).toBe(
      'No se pudieron guardar los ajustes de audio. Inténtalo de nuevo.',
    );
    expect(presenter.audioSettings).toEqual({
      soundEffectsEnabled: true,
      musicEnabled: false,
    });
  });
});
