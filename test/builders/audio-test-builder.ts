import type {
  AudioEffectCue,
  IAudioPlayer,
} from '@application/ports/audio-player';
import type { IAudioSettingsStore } from '@application/ports/audio-settings-store';
import {
  type AudioSettings,
  DEFAULT_AUDIO_SETTINGS,
} from '@domain/settings/audio-settings';

/** Object Mother / Test Doubles for audio settings and playback (CU-09, HU05, RF-18). */

export function anAudioSettings(
  overrides: Partial<AudioSettings> = {},
): AudioSettings {
  return {
    ...DEFAULT_AUDIO_SETTINGS,
    ...overrides,
  };
}

/** Keeps the stored audio settings in memory and can simulate persistence failures. */
export class FakeAudioSettingsStore implements IAudioSettingsStore {
  constructor(
    public stored: AudioSettings | null = null,
    private readonly options: {
      readonly failOnLoad?: boolean;
      readonly failOnSave?: boolean;
    } = {},
  ) {}

  load(): Promise<AudioSettings | null> {
    if (this.options.failOnLoad) {
      return Promise.reject(new Error('read failed'));
    }
    return Promise.resolve(this.stored);
  }

  save(settings: AudioSettings): Promise<void> {
    if (this.options.failOnSave) {
      return Promise.reject(new Error('disk full'));
    }
    this.stored = settings;
    return Promise.resolve();
  }
}

/** Records applied settings and played sound-effect cues without native audio. */
export class FakeAudioPlayer implements IAudioPlayer {
  readonly applied: AudioSettings[] = [];
  readonly playedEffects: AudioEffectCue[] = [];
  disposed = false;

  constructor(
    private readonly options: { readonly failOnPlayEffect?: boolean } = {},
  ) {}

  applySettings(settings: AudioSettings): void {
    this.applied.push(settings);
  }

  playEffect(cue: AudioEffectCue): void {
    if (this.options.failOnPlayEffect) {
      throw new Error('audio playback failed');
    }
    this.playedEffects.push(cue);
  }

  dispose(): void {
    this.disposed = true;
  }
}
