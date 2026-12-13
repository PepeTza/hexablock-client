/** Inclusive bounds for audio volume percentages (RF-18, HU05). */
export interface VolumeRange {
  readonly min: number;
  readonly max: number;
}

export const VOLUME_RANGE: VolumeRange = { min: 0, max: 100 };
export const DEFAULT_EFFECTS_VOLUME = 100;
export const DEFAULT_MUSIC_VOLUME = 35;
export const DEFAULT_PLACEMENT_HAPTICS_ENABLED = true;

/** Whether `value` is a whole volume number within `VOLUME_RANGE`. */
export function isVolume(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= VOLUME_RANGE.min &&
    value <= VOLUME_RANGE.max
  );
}

/**
 * Sound effects and background music settings (RF-18, HU05). Belongs to the
 * device and is never synced with the account (RN-41).
 */
export interface AudioSettings {
  readonly soundEffectsEnabled: boolean;
  readonly musicEnabled: boolean;
  readonly effectsVolume: number;
  readonly musicVolume: number;
}

/** CU-09 A1: on the first launch, music and sound effects start on. */
export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  soundEffectsEnabled: true,
  musicEnabled: true,
  effectsVolume: DEFAULT_EFFECTS_VOLUME,
  musicVolume: DEFAULT_MUSIC_VOLUME,
};
