import type { AudioSettings } from '@domain/settings/audio-settings';

/**
 * Port (DIP): keeps the player's sound-effect and music toggles on the phone
 * (CU-09 step 3, HU05). Belongs to the device and is never synced with the
 * account (RN-41).
 */
export interface IAudioSettingsStore {
  /** The stored audio settings, or `null` when nothing was chosen yet. */
  load(): Promise<AudioSettings | null>;
  save(settings: AudioSettings): Promise<void>;
}
