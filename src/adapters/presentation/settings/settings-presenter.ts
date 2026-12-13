import type { Either } from '@application/common/either';
import type { ChangeLanguageCommand } from '@application/use-cases/change-language';
import type { UpdatePlacementHapticsCommand } from '@application/use-cases/placement-haptics';
import type { UpdateAudioSettingsCommand } from '@application/use-cases/update-audio-settings';
import type { AsyncCommandService } from '@application/use-cases/use-case';
import {
  type AudioSettings,
  DEFAULT_AUDIO_SETTINGS,
  DEFAULT_PLACEMENT_HAPTICS_ENABLED,
  VOLUME_RANGE,
  type VolumeRange,
} from '@domain/settings/audio-settings';
import { type Language, SUPPORTED_LANGUAGES } from '@domain/settings/language';

import { LANGUAGE_NAMES } from '../i18n/catalogs';
import type { ITextSource } from '../i18n/text-source';

/** One language the player can pick. */
export interface LanguageOption {
  readonly language: Language;
  /** The language's name in that language (`Español`, `English`). */
  readonly label: string;
  readonly selected: boolean;
}

/** What the settings screen shows. */
export interface SettingsViewModel {
  readonly languageTitle: string;
  readonly languages: readonly LanguageOption[];
  readonly audioTitle: string;
  readonly soundEffectsLabel: string;
  readonly soundEffectsEnabled: boolean;
  readonly musicLabel: string;
  readonly musicEnabled: boolean;
  readonly musicVolume: number;
  readonly effectsVolume: number;
  readonly volumeRange: VolumeRange;
  readonly placementHapticsEnabled: boolean;
}

/** Dependencies of `SettingsPresenter`, wired in the composition root. */
export interface SettingsPresenterDependencies {
  readonly changeLanguage: AsyncCommandService<ChangeLanguageCommand, Language>;
  readonly updateAudioSettings: AsyncCommandService<
    UpdateAudioSettingsCommand,
    AudioSettings
  >;
  readonly updatePlacementHaptics?: AsyncCommandService<
    UpdatePlacementHapticsCommand,
    boolean
  >;
  readonly texts: ITextSource;
  readonly previewAudioSettings?: (settings: AudioSettings) => void;
  readonly initialAudioSettings?: AudioSettings;
  readonly initialPlacementHaptics?: boolean;
}

/**
 * Presenter for the settings screen (CU-09, HU05, HU06): lists the supported
 * languages, exposes the sound-effect, music and vibration settings, and
 * forwards changes to their respective use cases.
 */
export class SettingsPresenter {
  private currentAudio: AudioSettings;
  private currentHaptics: boolean;

  constructor(private readonly deps: SettingsPresenterDependencies) {
    this.currentAudio = deps.initialAudioSettings ?? DEFAULT_AUDIO_SETTINGS;
    this.currentHaptics =
      deps.initialPlacementHaptics ?? DEFAULT_PLACEMENT_HAPTICS_ENABLED;
  }

  get audioSettings(): AudioSettings {
    return this.currentAudio;
  }

  setAudioSettings(audioSettings: AudioSettings): void {
    this.currentAudio = audioSettings;
  }

  setPlacementHapticsEnabled(enabled: boolean): void {
    this.currentHaptics = enabled;
  }

  load(): SettingsViewModel {
    const current = this.deps.texts.language;
    const settingsMessages = this.deps.texts.messages().settings;
    return {
      languageTitle: settingsMessages.language,
      languages: SUPPORTED_LANGUAGES.map((language) => ({
        language,
        label: LANGUAGE_NAMES[language],
        selected: language === current,
      })),
      audioTitle: settingsMessages.audio,
      soundEffectsLabel: settingsMessages.soundEffects,
      soundEffectsEnabled: this.currentAudio.soundEffectsEnabled,
      musicLabel: settingsMessages.music,
      musicEnabled: this.currentAudio.musicEnabled,
      musicVolume: this.currentAudio.musicVolume,
      effectsVolume: this.currentAudio.effectsVolume,
      volumeRange: VOLUME_RANGE,
      placementHapticsEnabled: this.currentHaptics,
    };
  }

  /** `null` when it changed; otherwise the message to show. */
  async changeLanguage(language: Language): Promise<string | null> {
    const outcome: Either<Error, Language> | null =
      await this.deps.changeLanguage.execute({ language }).catch(() => null);
    return outcome !== null && outcome.isRight()
      ? null
      : this.deps.texts.messages().settings.languageSaveFailed;
  }

  /** `null` when sound effects toggled; otherwise the message to show. */
  toggleSoundEffects(): Promise<string | null> {
    return this.saveAudioSettings({
      ...this.currentAudio,
      soundEffectsEnabled: !this.currentAudio.soundEffectsEnabled,
    });
  }

  /** `null` when music toggled; otherwise the message to show. */
  toggleMusic(): Promise<string | null> {
    return this.saveAudioSettings({
      ...this.currentAudio,
      musicEnabled: !this.currentAudio.musicEnabled,
    });
  }

  /** `null` when placement vibration toggled; otherwise the message to show. */
  async togglePlacementHaptics(): Promise<string | null> {
    const next = !this.currentHaptics;
    if (this.deps.updatePlacementHaptics === undefined) {
      this.currentHaptics = next;
      return null;
    }
    const outcome: Either<Error, boolean> | null =
      await this.deps.updatePlacementHaptics
        .execute({ enabled: next })
        .catch(() => null);
    if (outcome !== null && outcome.isRight()) {
      this.currentHaptics = outcome.value;
      return null;
    }
    return this.deps.texts.messages().settings.hapticsSaveFailed;
  }

  previewMusicVolume(musicVolume: number | null): void {
    this.deps.previewAudioSettings?.(
      musicVolume === null
        ? this.currentAudio
        : { ...this.currentAudio, musicVolume },
    );
  }

  setEffectsVolume(effectsVolume: number): Promise<string | null> {
    return this.saveAudioSettings({ ...this.currentAudio, effectsVolume });
  }

  setMusicVolume(musicVolume: number): Promise<string | null> {
    return this.saveAudioSettings({ ...this.currentAudio, musicVolume });
  }

  private async saveAudioSettings(next: AudioSettings): Promise<string | null> {
    const outcome: Either<Error, AudioSettings> | null =
      await this.deps.updateAudioSettings.execute(next).catch(() => null);
    if (outcome !== null && outcome.isRight()) {
      this.currentAudio = outcome.value;
      return null;
    }
    return this.deps.texts.messages().settings.audioSaveFailed;
  }
}
