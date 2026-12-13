import type { AudioEffectCue } from '@application/ports/audio-player';

/**
 * Every sound-effect cue. The `Record` type makes `npm run typecheck` fail
 * when a cue is added to `AudioEffectCue` and not listed here, so the tests
 * that count players follow the port.
 */
const ALL_CUES: Record<AudioEffectCue, true> = {
  move: true,
  victory: true,
  defeat: true,
  'star-one': true,
  'star-two': true,
  'star-three': true,
  'new-record': true,
  'sort-chip-low': true,
  'sort-chip-mid': true,
  'sort-chip-high': true,
  'fit-place': true,
  'merge-pop': true,
  'combo-piano-1': true,
  'combo-piano-2': true,
  'combo-piano-3': true,
  'combo-piano-4': true,
  'combo-piano-5': true,
  'combo-piano-6': true,
};

function isCue(name: string): name is AudioEffectCue {
  return name in ALL_CUES;
}

export const EFFECT_CUES: readonly AudioEffectCue[] =
  Object.keys(ALL_CUES).filter(isCue);
