import type {
  AudioEffectCue,
  IAudioPlayer,
} from '@application/ports/audio-player';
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
