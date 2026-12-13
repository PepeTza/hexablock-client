import { createWebEffects } from '@frameworks/audio/web-effects.web';
import type { AudioEffectCue } from '@application/ports/audio-player';
import { AudioSettingsMother } from '@test/builders/audio-settings/audio-settings-mother';

jest.mock('expo-asset', () => ({
  Asset: { fromModule: (id: number) => ({ uri: String(id) }) },
}));

const sources = new Map<AudioEffectCue, number>([
  ['move', 1],
  ['victory', 2],
  ['fit-place', 3],
]);

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

function setup(resuming?: Promise<void>) {
  const events = new EventTarget();
  const start = jest.fn();
  const fetchAsset = jest.fn(() =>
    Promise.resolve(new Response(new ArrayBuffer(1))),
  );
  class FakeContext {
    state = resuming ? 'suspended' : 'running';
    async resume() {
      await resuming;
      this.state = 'running';
    }
    createGain() {
      return { gain: { value: 1 }, connect: jest.fn(), disconnect: jest.fn() };
    }
    createBufferSource() {
      return { connect: jest.fn(), start };
    }
    decodeAudioData() {
      return Promise.resolve({});
    }
    close() {
      return Promise.resolve();
    }
  }
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: Object.assign(events, { AudioContext: FakeContext }),
  });
  jest.spyOn(globalThis, 'fetch').mockImplementation(fetchAsset);
  const effects = createWebEffects(sources);
  if (!effects) throw new Error('Web Audio adapter unavailable');
  return { events, effects, start, fetchAsset };
}

const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
afterEach(() => {
  jest.restoreAllMocks();
  if (originalWindow)
    Object.defineProperty(globalThis, 'window', originalWindow);
  else Reflect.deleteProperty(globalThis, 'window');
});

it('defers loading until the first interaction and shares the pending move with playback', async () => {
  const { events, effects, start, fetchAsset } = setup();
  await flush();
  expect(fetchAsset).not.toHaveBeenCalled();
  events.dispatchEvent(new Event('pointerdown'));
  effects.play('move');
  await flush();
  expect(fetchAsset).toHaveBeenCalledTimes(2);
  expect(fetchAsset).toHaveBeenCalledWith('1');
  expect(fetchAsset).toHaveBeenCalledWith('3');
  expect(start).toHaveBeenCalledTimes(1);
  effects.play('victory');
  await flush();
  expect(fetchAsset).toHaveBeenCalledTimes(3);
  expect(start).toHaveBeenCalledTimes(2);
  effects.dispose();
});

it('retains the first cue if decoding finishes before the context resumes', async () => {
  let resume!: () => void;
  const pending = new Promise<void>((resolve) => {
    resume = resolve;
  });
  const { events, effects, start } = setup(pending);
  events.dispatchEvent(new Event('pointerdown'));
  effects.play('move');
  await flush();
  expect(start).not.toHaveBeenCalled();
  resume();
  await flush();
  expect(start).toHaveBeenCalledTimes(1);
  effects.dispose();
});

it('skips muted effects and permits the first cue after unmuting', async () => {
  const { events, effects, start, fetchAsset } = setup();
  effects.applySettings(AudioSettingsMother.withMusicOnly());
  events.dispatchEvent(new Event('pointerdown'));
  effects.play('move');
  await flush();
  expect(fetchAsset).not.toHaveBeenCalled();
  effects.applySettings(AudioSettingsMother.aDefaultAudioSettings());
  effects.play('move');
  await flush();
  expect(start).toHaveBeenCalledTimes(1);
  effects.dispose();
});
