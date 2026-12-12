import {
  ExpoAudioPlayer,
  type NativeAudioHandle,
} from '@frameworks/audio/expo-audio-player';
import { anAudioSettings } from '@test/builders/audio-test-builder';

class FakeNativeAudioHandle implements NativeAudioHandle {
  loop = false;
  protected isMuted = false;
  get muted(): boolean {
    return this.isMuted;
  }
  set muted(value: boolean) {
    this.isMuted = value;
  }
  volume = 1;
  playing = false;
  playCount = 0;
  pauseCount = 0;
  seekTargets: number[] = [];
  removed = false;

  constructor(readonly source: unknown) {}

  play(): void {
    this.playing = true;
    this.playCount++;
  }

  pause(): void {
    this.playing = false;
    this.pauseCount++;
  }

  seekTo(seconds: number): Promise<void> {
    this.seekTargets.push(seconds);
    return Promise.resolve();
  }

  remove(): void {
    this.removed = true;
  }
}

function flushMicrotasks(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

describe('ExpoAudioPlayer', () => {
  it('warms only gameplay cues and reuses delayed effects at the current volume', async () => {
    const created: FakeNativeAudioHandle[] = [];
    const player = new ExpoAudioPlayer(() =>
      Promise.resolve((source) => {
        const handle = new FakeNativeAudioHandle(source);
        created.push(handle);
        return handle;
      }),
    );
    player.applySettings(
      anAudioSettings({ soundEffectsEnabled: true, effectsVolume: 25 }),
    );
    await flushMicrotasks();
    expect(created).toHaveLength(7);
    player.playEffect('victory');
    await flushMicrotasks();
    expect(created).toHaveLength(8);
    expect(created[7]?.volume).toBe(0.25);
    player.playEffect('victory');
    await flushMicrotasks();
    expect(created[7]?.playCount).toBe(2);
    for (const cue of [
      'defeat',
      'new-record',
      'star-one',
      'star-two',
      'star-three',
      'combo-piano-1',
      'combo-piano-2',
      'combo-piano-3',
      'combo-piano-4',
      'combo-piano-5',
      'combo-piano-6',
    ] as const)
      player.playEffect(cue);
    await flushMicrotasks();
    expect(created).toHaveLength(19);
    player.dispose();
    expect(created.every((handle) => handle.removed)).toBe(true);
  });

  it('should_loop_music_and_mute_or_pause_according_to_settings', async () => {
    // Arrange
    const created: FakeNativeAudioHandle[] = [];
    const player = new ExpoAudioPlayer(() =>
      Promise.resolve((source) => {
        const handle = new FakeNativeAudioHandle(source);
        created.push(handle);
        return handle;
      }),
    );

    // Act
    player.applySettings(
      anAudioSettings({ musicEnabled: true, soundEffectsEnabled: false }),
    );
    await flushMicrotasks();
    const music = created[0];
    expect(created).toHaveLength(1);
    const playedWhileOn = music?.playing;

    player.applySettings(
      anAudioSettings({ musicEnabled: false, soundEffectsEnabled: true }),
    );

    // Assert
    const effects = created.slice(1);
    expect(effects).toHaveLength(6);
    expect(playedWhileOn).toBe(true);
    expect(music?.loop).toBe(true);
    expect(music?.muted).toBe(true);
    expect(music?.playing).toBe(false);
    expect(music?.pauseCount).toBe(1);
    expect(effects.every((each) => each.muted === false)).toBe(true);
    player.dispose();
    expect(created.every((each) => each.removed)).toBe(true);
  });

  it('changes the volume of the playing soundtrack without starting it over', async () => {
    const created: FakeNativeAudioHandle[] = [];
    const player = new ExpoAudioPlayer(() =>
      Promise.resolve((source) => {
        const handle = new FakeNativeAudioHandle(source);
        created.push(handle);
        return handle;
      }),
    );
    player.applySettings(anAudioSettings({ musicEnabled: true }));
    await flushMicrotasks();
    const music = created[0];
    const initialPlayCount = music?.playCount;

    player.applySettings({
      ...anAudioSettings({ musicEnabled: true }),
      musicVolume: 25,
    });
    expect(music?.volume).toBe(0.25);
    player.applySettings({
      ...anAudioSettings({ musicEnabled: true }),
      musicVolume: 65,
    });
    expect(music?.volume).toBe(0.65);
    expect(music?.playing).toBe(true);
    expect(music?.playCount).toBe(initialPlayCount);
    player.dispose();
  });

  it('sets gain after unmuting because Android can restore the previous gain', async () => {
    class AndroidHandle extends FakeNativeAudioHandle {
      override get muted(): boolean {
        return this.isMuted;
      }
      override set muted(value: boolean) {
        this.isMuted = value;
        this.volume = value ? 0 : 1;
      }
    }
    const players: AndroidHandle[] = [];
    const player = new ExpoAudioPlayer(() =>
      Promise.resolve((source) => {
        const handle = new AndroidHandle(source);
        players.push(handle);
        return handle;
      }),
    );
    player.applySettings({
      ...anAudioSettings({ musicEnabled: false }),
      musicVolume: 0,
    });
    await flushMicrotasks();
    player.applySettings({
      ...anAudioSettings({ musicEnabled: true }),
      musicVolume: 0,
    });
    expect(players[0]?.volume).toBe(0);
    expect(players[0]?.playing).toBe(false);
    player.dispose();
  });

  it('adjusts effects independently of the music volume', async () => {
    const handles: FakeNativeAudioHandle[] = [];
    const player = new ExpoAudioPlayer(() =>
      Promise.resolve((source) => {
        const handle = new FakeNativeAudioHandle(source);
        handles.push(handle);
        return handle;
      }),
    );
    player.applySettings({
      ...anAudioSettings(),
      musicVolume: 35,
      effectsVolume: 25,
    });
    await flushMicrotasks();
    expect(handles[0]?.volume).toBe(0.35);
    expect(handles.slice(1).every((handle) => handle.volume === 0.25)).toBe(
      true,
    );
    player.applySettings({
      ...anAudioSettings(),
      musicVolume: 35,
      effectsVolume: 0,
    });
    expect(handles[0]?.volume).toBe(0.35);
    expect(handles.slice(1).every((handle) => handle.volume === 0)).toBe(true);
    player.dispose();
  });

  it('plays the earned star tones in distinct players and respects effects mute', async () => {
    const created: FakeNativeAudioHandle[] = [];
    const player = new ExpoAudioPlayer(() =>
      Promise.resolve((source) => {
        const handle = new FakeNativeAudioHandle(source);
        created.push(handle);
        return handle;
      }),
    );
    player.applySettings(anAudioSettings({ soundEffectsEnabled: true }));
    await flushMicrotasks();
    player.playEffect('star-one');
    player.playEffect('star-two');
    await flushMicrotasks();
    expect(created.slice(7).map((handle) => handle.playCount)).toEqual([1, 1]);
    player.applySettings(anAudioSettings({ soundEffectsEnabled: false }));
    player.playEffect('star-three');
    await flushMicrotasks();
    expect(created).toHaveLength(9);
    expect(created.slice(7).map((handle) => handle.playCount)).toEqual([1, 1]);
    player.dispose();
  });

  it('should_rewind_and_play_effect_when_sound_effects_are_enabled_and_skip_when_muted', async () => {
    // Arrange
    const created: FakeNativeAudioHandle[] = [];
    const player = new ExpoAudioPlayer(() =>
      Promise.resolve((source) => {
        const handle = new FakeNativeAudioHandle(source);
        created.push(handle);
        return handle;
      }),
    );
    player.applySettings(
      anAudioSettings({ soundEffectsEnabled: true, musicEnabled: false }),
    );
    await flushMicrotasks();
    const moveHandle = created[1];

    // Act
    player.playEffect('move');
    await flushMicrotasks();
    player.applySettings(
      anAudioSettings({ soundEffectsEnabled: false, musicEnabled: false }),
    );
    player.playEffect('move');
    await flushMicrotasks();

    // Assert
    expect(moveHandle?.seekTargets).toEqual([0]);
    expect(moveHandle?.playCount).toBe(1);
  });

  it('should_degrade_silently_when_native_audio_module_is_unavailable', async () => {
    // Arrange
    const player = new ExpoAudioPlayer(() => Promise.resolve(null));

    // Act & Assert
    expect(() => {
      player.applySettings(anAudioSettings());
      player.playEffect('victory');
    }).not.toThrow();
    await flushMicrotasks();
    player.dispose();
  });
});
