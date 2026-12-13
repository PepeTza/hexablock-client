import { LanguageTexts } from '@adapters/presentation/i18n/text-source';
import {
  SettingsPresenter,
  type SettingsViewModel,
} from '@adapters/presentation/settings/settings-presenter';
import {
  ChangeLanguageUseCase,
  type ChangeLanguageCommand,
} from '@application/use-cases/change-language';
import { UpdatePlacementHapticsUseCase } from '@application/use-cases/placement-haptics';
import { UpdateAudioSettingsUseCase } from '@application/use-cases/update-audio-settings';
import type { AsyncCommandService } from '@application/use-cases/use-case';
import {
  type AudioSettings,
  DEFAULT_AUDIO_SETTINGS,
} from '@domain/settings/audio-settings';
import type { Language } from '@domain/settings/language';

import {
  InMemoryAudioSettingsStore,
  InMemoryHapticsSettingStore,
  RecordingAudioPlayer,
} from '../audio-settings/audio-fakes';
import { RecordingEventBus } from '../fakes/recording-event-bus';
import { InMemoryLanguageSettingStore } from '../language/language-fakes';
import { aFailingUseCase, type UseCaseFailure } from './failing-use-case';

/** Which volume slider the player moves. */
export type VolumeKind = 'music' | 'effects';

/**
 * Testing API: the settings screen's presenter (CU-09, HU05, HU06). `given`
 * records the language, the audio settings the app hands over first and
 * how saving fails; the first `when` builds the presenter on the real
 * `ChangeLanguageUseCase` and `UpdateAudioSettingsUseCase` (with the
 * in-memory stores and the recording audio player) and every `when` after
 * it acts on the same one; `then` reads what the presenter answered and
 * shows, the stores and the audio player.
 */
export class SettingsPresenterTestAPI {
  private language: Language = 'en';
  private initialAudio: AudioSettings | undefined;
  private initialHaptics: boolean | undefined;
  private savingAudioFails = false;
  private savingHapticsFails = false;
  private languageFailure: UseCaseFailure | null = null;
  private readonly languageStore = new InMemoryLanguageSettingStore(null);
  private readonly audioStore = new InMemoryAudioSettingsStore();
  private readonly hapticsStore = new InMemoryHapticsSettingStore();
  private readonly audioPlayer = new RecordingAudioPlayer();
  private readonly previews: AudioSettings[] = [];
  private current: SettingsPresenter | undefined;
  private answer: string | null | undefined;
  private shown: SettingsViewModel | undefined;

  // GIVEN
  givenTheLanguage(language: Language): this {
    this.language = language;
    return this;
  }

  /** The audio settings the app read before opening the screen. */
  givenTheAudioSettings(settings: Partial<AudioSettings>): this {
    this.initialAudio = { ...DEFAULT_AUDIO_SETTINGS, ...settings };
    return this;
  }

  givenSavingTheAudioFails(): this {
    this.savingAudioFails = true;
    return this;
  }

  givenChangingTheLanguageFails(failure: UseCaseFailure): this {
    this.languageFailure = failure;
    return this;
  }

  givenThePlacementHapticsIs(enabled: boolean): this {
    this.initialHaptics = enabled;
    return this;
  }

  givenSavingPlacementHapticsFails(): this {
    this.savingHapticsFails = true;
    return this;
  }

  // WHEN
  whenTheScreenLoads(): this {
    this.shown = this.presenter().load();
    return this;
  }

  async whenThePlayerChoosesTheLanguage(language: Language): Promise<this> {
    this.answer = await this.presenter().changeLanguage(language);
    return this;
  }

  async whenThePlayerTogglesSoundEffects(): Promise<this> {
    this.answer = await this.presenter().toggleSoundEffects();
    return this;
  }

  async whenThePlayerTogglesMusic(): Promise<this> {
    this.answer = await this.presenter().toggleMusic();
    return this;
  }

  async whenThePlayerTogglesPlacementHaptics(): Promise<this> {
    this.answer = await this.presenter().togglePlacementHaptics();
    return this;
  }

  async whenThePlayerSetsTheVolume(
    kind: VolumeKind,
    volume: number,
  ): Promise<this> {
    const presenter = this.presenter();
    this.answer = await (kind === 'music'
      ? presenter.setMusicVolume(volume)
      : presenter.setEffectsVolume(volume));
    return this;
  }

  /** The player drags the music slider without letting it go. */
  whenThePlayerDragsTheMusicVolumeTo(volume: number): this {
    this.presenter().previewMusicVolume(volume);
    return this;
  }

  /** The player lets the slider go without saving: the preview ends. */
  whenThePreviewEnds(): this {
    this.presenter().previewMusicVolume(null);
    return this;
  }

  /** The app hands over audio settings it read or heard about. */
  whenTheAppHandsOverTheAudioSettings(settings: Partial<AudioSettings>): this {
    this.presenter().setAudioSettings({
      ...DEFAULT_AUDIO_SETTINGS,
      ...settings,
    });
    return this;
  }

  // THEN
  thenTheScreenShows(viewModel: SettingsViewModel): this {
    expect(this.shown).toEqual(viewModel);
    return this;
  }

  /** The change went through: no message to show. */
  thenItSucceeds(): this {
    expect(this.answer).toBeNull();
    return this;
  }

  thenTheMessageReads(message: string): this {
    expect(this.answer).toBe(message);
    return this;
  }

  thenTheLanguageIsSaved(language: Language): this {
    this.built();
    expect(this.languageStore.stored()).toBe(language);
    return this;
  }

  /** The presenter holds `settings`, and the screen shows them. */
  thenTheAudioSettingsAre(settings: Partial<AudioSettings>): this {
    const expected = { ...DEFAULT_AUDIO_SETTINGS, ...settings };
    const presenter = this.built();
    expect(presenter.audioSettings).toEqual(expected);
    expect(presenter.load()).toMatchObject({
      soundEffectsEnabled: expected.soundEffectsEnabled,
      musicEnabled: expected.musicEnabled,
    });
    return this;
  }

  thenTheScreenShowsTheVolume(kind: VolumeKind, volume: number): this {
    const { musicVolume, effectsVolume } = this.built().load();
    expect(kind === 'music' ? musicVolume : effectsVolume).toBe(volume);
    return this;
  }

  thenTheScreenShowsPlacementHaptics(enabled: boolean): this {
    expect(this.built().load().placementHapticsEnabled).toBe(enabled);
    return this;
  }

  thenPlacementHapticsIsSaved(enabled: boolean): this {
    this.built();
    expect(this.hapticsStore.stored()).toBe(enabled);
    return this;
  }

  /** The settings the presenter holds were stored and applied. */
  thenTheAudioSettingsAreSavedAndApplied(): this {
    const settings = this.built().audioSettings;
    expect(this.audioStore.stored()).toEqual(settings);
    expect(this.audioPlayer.current()).toEqual(settings);
    return this;
  }

  thenNoAudioSettingsAreSaved(): this {
    this.built();
    expect(this.audioStore.stored()).toBeNull();
    expect(this.audioPlayer.current()).toBeNull();
    return this;
  }

  /** The audio the player heard last while dragging. */
  thenThePreviewIs(settings: Partial<AudioSettings>): this {
    expect(this.previews.at(-1)).toEqual({
      ...DEFAULT_AUDIO_SETTINGS,
      ...settings,
    });
    return this;
  }

  private presenter(): SettingsPresenter {
    if (this.current !== undefined) return this.current;
    const events = new RecordingEventBus();
    if (this.savingAudioFails)
      this.audioStore.failSavingWith(new Error('disk full'));
    if (this.savingHapticsFails)
      this.hapticsStore.failSavingWith(new Error('disk full'));
    this.current = new SettingsPresenter({
      changeLanguage: this.theLanguageChange(events),
      updateAudioSettings: new UpdateAudioSettingsUseCase({
        settings: this.audioStore,
        audio: this.audioPlayer,
        events,
      }),
      updatePlacementHaptics: new UpdatePlacementHapticsUseCase({
        settings: this.hapticsStore,
      }),
      texts: new LanguageTexts(this.language),
      previewAudioSettings: (settings) => this.previews.push(settings),
      initialAudioSettings: this.initialAudio,
      initialPlacementHaptics: this.initialHaptics,
    });
    return this.current;
  }

  private theLanguageChange(
    events: RecordingEventBus,
  ): AsyncCommandService<ChangeLanguageCommand, Language> {
    if (this.languageFailure !== null)
      return aFailingUseCase(this.languageFailure);
    return new ChangeLanguageUseCase({ settings: this.languageStore, events });
  }

  /** The presenter a `when` built; a `then` without a `when` fails. */
  private built(): SettingsPresenter {
    expect(this.current).toBeDefined();
    if (this.current === undefined) throw new Error('No when ran');
    return this.current;
  }
}
