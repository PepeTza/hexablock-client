import type { IAudioPlayer } from '@application/ports/audio-player';

const PIANO_CUES = [
  'combo-piano-1',
  'combo-piano-2',
  'combo-piano-3',
  'combo-piano-4',
  'combo-piano-5',
  'combo-piano-6',
] as const;

export function playComboSound(
  audio: Pick<IAudioPlayer, 'playEffect'>,
  count: number,
): void {
  const cue = PIANO_CUES[Math.min(count, PIANO_CUES.length) - 1];
  if (cue !== undefined) audio.playEffect(cue);
}
