import type { AudioEffectCue } from '@application/ports/audio-player';

/** Common moves are ready before play. Outcome and combo cues load on demand. */
export const initialCues: readonly AudioEffectCue[] = [
  'move',
  'fit-place',
  'merge-pop',
  'sort-chip-low',
  'sort-chip-mid',
  'sort-chip-high',
];
