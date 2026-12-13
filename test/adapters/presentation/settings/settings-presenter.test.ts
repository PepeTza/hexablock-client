import type { UseCaseFailure } from '@test/builders/app-presenters/failing-use-case';
import { SettingsPresenterTestAPI } from '@test/builders/app-presenters/settings-presenter-test-api';

const FAILURES: UseCaseFailure[] = ['returns-an-error', 'throws'];

describe('SettingsPresenter', () => {
  let settings: SettingsPresenterTestAPI;

  beforeEach(() => {
    settings = new SettingsPresenterTestAPI();
  });

  it('should_list_every_language_by_its_own_name_and_mark_the_current_one_when_loading', () => {
    // Given
    settings.givenTheLanguage('es');

    // When
    settings.whenTheScreenLoads();

    // Then
    settings.thenTheScreenShows({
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
      volumeRange: { min: 0, max: 100 },
      placementHapticsEnabled: true,
    });
  });

  it('should_save_the_language_when_the_change_succeeds', async () => {
    // Given: the texts are in English (the default).

    // When
    await settings.whenThePlayerChoosesTheLanguage('es');

    // Then
    settings.thenItSucceeds().thenTheLanguageIsSaved('es');
  });

  it.each(FAILURES)(
    'should_show_a_message_in_the_current_language_when_the_change_fails (%s)',
    async (failure) => {
      // Given
      settings.givenTheLanguage('es').givenChangingTheLanguageFails(failure);

      // When
      await settings.whenThePlayerChoosesTheLanguage('en');

      // Then
      settings.thenTheMessageReads(
        'No se pudo guardar el idioma. Inténtalo de nuevo.',
      );
    },
  );

  it('should_toggle_sound_effects_and_keep_music_unchanged_when_toggled', async () => {
    // Given: sound effects and music are on (the default).

    // When
    await settings.whenThePlayerTogglesSoundEffects();

    // Then
    settings
      .thenItSucceeds()
      .thenTheAudioSettingsAre({
        soundEffectsEnabled: false,
        musicEnabled: true,
      })
      .thenTheAudioSettingsAreSavedAndApplied();
  });

  it('should_toggle_music_and_keep_sound_effects_unchanged_when_toggled', async () => {
    // Given: sound effects and music are on (the default).

    // When
    await settings.whenThePlayerTogglesMusic();

    // Then
    settings
      .thenItSucceeds()
      .thenTheAudioSettingsAre({
        soundEffectsEnabled: true,
        musicEnabled: false,
      })
      .thenTheAudioSettingsAreSavedAndApplied();
  });

  it.each(['music', 'effects'] as const)(
    'should_save_and_show_the_volume_when_the_player_sets_it (%s)',
    async (kind) => {
      // Given: no volume was ever set (the default).

      // When
      await settings.whenThePlayerSetsTheVolume(kind, 60);

      // Then
      settings
        .thenItSucceeds()
        .thenTheScreenShowsTheVolume(kind, 60)
        .thenTheAudioSettingsAreSavedAndApplied();
    },
  );

  it('should_keep_previous_audio_settings_and_show_localized_error_when_saving_fails', async () => {
    // Given
    settings
      .givenTheLanguage('es')
      .givenTheAudioSettings({ soundEffectsEnabled: true, musicEnabled: false })
      .givenSavingTheAudioFails();

    // When
    await settings.whenThePlayerTogglesSoundEffects();

    // Then
    settings
      .thenTheMessageReads(
        'No se pudieron guardar los ajustes de audio. Inténtalo de nuevo.',
      )
      .thenTheAudioSettingsAre({
        soundEffectsEnabled: true,
        musicEnabled: false,
      })
      .thenNoAudioSettingsAreSaved();
  });

  it('should_keep_previous_audio_settings_when_the_volume_is_out_of_range', async () => {
    // Given: sound effects and music are on (the default).

    // When
    await settings.whenThePlayerSetsTheVolume('music', 101);

    // Then
    settings
      .thenTheMessageReads('Audio settings could not be saved. Try again.')
      .thenTheAudioSettingsAre({
        soundEffectsEnabled: true,
        musicEnabled: true,
      })
      .thenNoAudioSettingsAreSaved();
  });

  it('should_preview_the_music_volume_without_saving_it_when_the_player_drags_it', () => {
    // Given
    settings.givenTheAudioSettings({ musicVolume: 35 });

    // When
    settings.whenThePlayerDragsTheMusicVolumeTo(80);

    // Then
    settings
      .thenThePreviewIs({
        soundEffectsEnabled: true,
        musicEnabled: true,
        musicVolume: 80,
      })
      .thenTheScreenShowsTheVolume('music', 35)
      .thenNoAudioSettingsAreSaved();
  });

  it('should_play_the_held_settings_again_when_the_preview_ends', () => {
    // Given
    settings.givenTheAudioSettings({ musicVolume: 35 });

    // When
    settings.whenThePlayerDragsTheMusicVolumeTo(80).whenThePreviewEnds();

    // Then
    settings.thenThePreviewIs({
      soundEffectsEnabled: true,
      musicEnabled: true,
      musicVolume: 35,
    });
  });

  it('should_show_the_audio_settings_when_the_app_hands_them_over', () => {
    // Given: the screen opened with the default audio settings.

    // When
    settings.whenTheAppHandsOverTheAudioSettings({
      musicEnabled: false,
      effectsVolume: 40,
    });

    // Then
    settings
      .thenTheAudioSettingsAre({
        soundEffectsEnabled: true,
        musicEnabled: false,
        effectsVolume: 40,
      })
      .thenTheScreenShowsTheVolume('effects', 40);
  });

  it('should_toggle_placement_haptics_when_the_player_switches_it', async () => {
    // Given
    settings.givenThePlacementHapticsIs(true);

    // When
    await settings.whenThePlayerTogglesPlacementHaptics();

    // Then
    settings
      .thenItSucceeds()
      .thenPlacementHapticsIsSaved(false)
      .thenTheScreenShowsPlacementHaptics(false);
  });
});
