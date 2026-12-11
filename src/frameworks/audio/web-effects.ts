import type { AudioEffectCue } from '@application/ports/audio-player';
import type { AudioSettings } from '@domain/settings/audio-settings';

export interface WebEffects {
  applySettings(settings: AudioSettings): void;
  play(cue: AudioEffectCue): void;
  dispose(): void;
}

export const createWebEffects: (
  sources: ReadonlyMap<AudioEffectCue, number>,
) => WebEffects | null = () => null;
