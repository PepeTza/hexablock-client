import type { AudioSettings } from '@domain/settings/audio-settings';

/** Named sound-effect cues triggered by gameplay and outcomes (RF-18). */
export type AudioEffectCue =
  | 'move'
  | 'victory'
  | 'defeat'
  | 'star-one'
  | 'star-two'
  | 'star-three'
  | 'new-record'
  | 'sort-chip-low'
  | 'sort-chip-mid'
  | 'sort-chip-high'
  | 'fit-place'
  | 'merge-pop'
  | 'combo-piano-1'
  | 'combo-piano-2'
  | 'combo-piano-3'
  | 'combo-piano-4'
  | 'combo-piano-5'
  | 'combo-piano-6';

/**
 * Port (DIP, Adapter): plays background music and sound effects according to
 * the active `AudioSettings` (RF-18, HU05), keeping `expo-audio` in layer 4.
 */
export interface IAudioPlayer {
  applySettings(settings: AudioSettings): void;
  playEffect(cue: AudioEffectCue): void;
  dispose?(): void;
}
