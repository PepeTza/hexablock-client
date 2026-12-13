import {
  type AudioSettings,
  DEFAULT_AUDIO_SETTINGS,
} from '@domain/settings/audio-settings';

export interface AudioVolumes {
  /** Percentage from 0 to 100. */
  readonly musicVolume?: number;
  readonly effectsVolume?: number;
}

interface BuildData extends AudioVolumes {
  readonly musicEnabled: boolean;
  readonly soundEffectsEnabled: boolean;
}

/**
 * Object Mother (test data): the audio settings a player can have. The
 * neutral actor is the first launch (CU-09 A1): music and effects on, no
 * volumes chosen. Named actors say which switch is the test's condition.
 * `build` is the only assembler and refuses a volume outside 0 to 100.
 */
export class AudioSettingsMother {
  static aDefaultAudioSettings(volumes: AudioVolumes = {}): AudioSettings {
    return AudioSettingsMother.build({
      musicEnabled: DEFAULT_AUDIO_SETTINGS.musicEnabled,
      soundEffectsEnabled: DEFAULT_AUDIO_SETTINGS.soundEffectsEnabled,
      ...volumes,
    });
  }

  static withMusicOnly(volumes: AudioVolumes = {}): AudioSettings {
    return AudioSettingsMother.build({
      ...volumes,
      musicEnabled: true,
      soundEffectsEnabled: false,
    });
  }

  static withEffectsOnly(volumes: AudioVolumes = {}): AudioSettings {
    return AudioSettingsMother.build({
      ...volumes,
      musicEnabled: false,
      soundEffectsEnabled: true,
    });
  }

  static withEverythingMuted(volumes: AudioVolumes = {}): AudioSettings {
    return AudioSettingsMother.build({
      ...volumes,
      musicEnabled: false,
      soundEffectsEnabled: false,
    });
  }

  private static build(data: BuildData): AudioSettings {
    for (const volume of [data.musicVolume, data.effectsVolume]) {
      if (volume !== undefined && !(volume >= 0 && volume <= 100)) {
        throw new Error('AudioSettingsMother: refused a volume outside 0-100');
      }
    }
    return {
      musicEnabled: data.musicEnabled,
      soundEffectsEnabled: data.soundEffectsEnabled,
      ...(data.musicVolume === undefined
        ? {}
        : { musicVolume: data.musicVolume }),
      ...(data.effectsVolume === undefined
        ? {}
        : { effectsVolume: data.effectsVolume }),
    };
  }
}
