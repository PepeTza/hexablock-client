import type { AudioEffectCue } from '@application/ports/audio-player';
import type { FinishReason } from '@domain/progress/progress-model';

/** The rising piano notes of a combo (RF-18), lowest first. */
const PIANO_NOTES = [
  'combo-piano-1',
  'combo-piano-2',
  'combo-piano-3',
  'combo-piano-4',
  'combo-piano-5',
  'combo-piano-6',
] as const;

/**
 * The piano note of step `step` (from 1) of a combo; past the highest note
 * the combo keeps playing it, and step 0 plays nothing.
 */
export function comboNote(step: number): AudioEffectCue | null {
  if (step < 1) return null;
  return PIANO_NOTES[Math.min(step, PIANO_NOTES.length) - 1] ?? null;
}

/** The notes of a combo of `count` steps, one per step. */
export function comboNotes(count: number): readonly AudioEffectCue[] {
  return Array.from({ length: count }, (_, index) =>
    comboNote(index + 1),
  ).filter((note) => note !== null);
}

/** The record jingle, when a move first beats the saved high score. */
export function recordSound(newRecord: boolean): AudioEffectCue | null {
  return newRecord ? 'new-record' : null;
}

/** What a game that ended plays (D-26): only a defeat has a sound. */
export function finishSound(reason: FinishReason): AudioEffectCue | null {
  return reason === 'defeat' ? 'defeat' : null;
}
