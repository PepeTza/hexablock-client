import type { NativeAudioHandle } from '@frameworks/audio/expo-audio-player';

/** Fake: one native audio player, kept in memory. */
export class FakeNativeAudioHandle implements NativeAudioHandle {
  loop = false;
  volume = 1;
  playing = false;
  playCount = 0;
  pauseCount = 0;
  seekTargets: number[] = [];
  removed = false;
  protected isMuted = false;

  get muted(): boolean {
    return this.isMuted;
  }

  set muted(value: boolean) {
    this.isMuted = value;
  }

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

/**
 * An Android player: changing `muted` also resets the gain, so a player that
 * is unmuted comes back at full gain whatever it had.
 */
export class AndroidLikeAudioHandle extends FakeNativeAudioHandle {
  override get muted(): boolean {
    return this.isMuted;
  }

  override set muted(value: boolean) {
    this.isMuted = value;
    this.volume = value ? 0 : 1;
  }
}
