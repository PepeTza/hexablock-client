import { Asset } from 'expo-asset';

import type { AudioEffectCue } from '@application/ports/audio-player';

import type { WebEffects } from './web-effects';

const initialCues: AudioEffectCue[] = [
  'move',
  'fit-place',
  'merge-pop',
  'sort-chip-low',
  'sort-chip-mid',
  'sort-chip-high',
];

const unlockEvents = [
  'pointerdown',
  'pointerup',
  'touchend',
  'click',
  'keydown',
];

export function createWebEffects(
  sources: ReadonlyMap<AudioEffectCue, number>,
): WebEffects | null {
  if (typeof window === 'undefined' || !window.AudioContext) return null;
  let context: AudioContext;
  try {
    context = new window.AudioContext();
  } catch {
    return null;
  }

  const gain = context.createGain();
  gain.connect(context.destination);
  const buffers = new Map<AudioEffectCue, Promise<AudioBuffer | null>>();
  let disposed = false;
  let warmed = false;
  let resuming: Promise<void> | undefined;

  function load(cue: AudioEffectCue): Promise<AudioBuffer | null> {
    const pending = buffers.get(cue);
    if (pending) return pending;

    const buffer = Promise.resolve()
      .then(async () => {
        const source = sources.get(cue);
        if (source === undefined) return null;
        const response = await fetch(Asset.fromModule(source).uri);
        if (!response.ok) return null;
        const bytes = await response.arrayBuffer();
        return disposed ? null : context.decodeAudioData(bytes);
      })
      .catch(() => null);
    buffers.set(cue, buffer);
    void buffer.then((decoded) => {
      if (decoded === null) buffers.delete(cue);
    });
    return buffer;
  }

  function unlock(): void {
    // WebKit requires resume to be called directly inside a user gesture.
    if (context.state !== 'running') {
      resuming = context.resume().catch(() => undefined);
    }
    if (!warmed && gain.gain.value > 0) {
      warmed = true;
      for (const cue of initialCues) {
        if (sources.has(cue)) void load(cue);
      }
    }
  }

  for (const event of unlockEvents)
    window.addEventListener(event, unlock, true);

  return {
    applySettings(settings) {
      gain.gain.value = settings.soundEffectsEnabled
        ? (settings.effectsVolume ?? 100) / 100
        : 0;
    },
    play(cue) {
      if (gain.gain.value === 0) return;
      void load(cue).then(async (buffer) => {
        if (context.state !== 'running') await resuming;
        if (disposed || buffer === null || gain.gain.value === 0) return;
        if (context.state !== 'running') return;

        const source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(gain);
        source.onended = () => source.disconnect();
        source.start();
      });
    },
    dispose() {
      disposed = true;
      for (const event of unlockEvents) {
        window.removeEventListener(event, unlock, true);
      }
      buffers.clear();
      gain.disconnect();
      void context.close().catch(() => undefined);
    },
  };
}
