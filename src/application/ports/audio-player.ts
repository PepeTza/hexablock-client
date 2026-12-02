import type { AudioSettings } from '@domain/settings/audio-settings';

/** Named sound-effect cues triggered by gameplay and outcomes (RF-18). */
export type AudioEffectCue = 'move' | 'victory' | 'defeat';

/**
 * Port (DIP, Adapter): plays background music and sound effects according to
 * the active `AudioSettings` (RF-18, HU05), keeping `expo-audio` in layer 4.
 */
export interface IAudioPlayer {
  applySettings(settings: AudioSettings): void;
  playEffect(cue: AudioEffectCue): void;
  dispose?(): void;
}
