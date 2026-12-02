import {
  ExpoAudioPlayer,
  type NativeAudioHandle,
} from '@frameworks/audio/expo-audio-player';
import { anAudioSettings } from '@test/builders/audio-test-builder';

class FakeNativeAudioHandle implements NativeAudioHandle {
  loop = false;
  muted = false;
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
    const effects = created.slice(1);
    const playedWhileOn = music?.playing;

    player.applySettings(
      anAudioSettings({ musicEnabled: false, soundEffectsEnabled: true }),
    );

    // Assert
    expect(created).toHaveLength(4);
    expect(playedWhileOn).toBe(true);
    expect(music?.loop).toBe(true);
    expect(music?.muted).toBe(true);
    expect(music?.playing).toBe(false);
    expect(music?.pauseCount).toBe(1);
    expect(effects.every((each) => each.muted === false)).toBe(true);
    player.dispose();
    expect(created.every((each) => each.removed)).toBe(true);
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
