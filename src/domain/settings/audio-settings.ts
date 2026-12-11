/**
 * Sound effects and background music toggles (RF-18, HU05). Belongs to the
 * device and is never synced with the account (RN-41).
 */
export interface AudioSettings {
  readonly soundEffectsEnabled: boolean;
  readonly musicEnabled: boolean;
  /** Percentage from 0 to 100. Older local settings use the default. */
  readonly effectsVolume?: number;
  readonly musicVolume?: number;
}

export const DEFAULT_MUSIC_VOLUME = 35;

/** CU-09 A1: on the first launch, music and sound effects start on. */
export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  soundEffectsEnabled: true,
  musicEnabled: true,
};
