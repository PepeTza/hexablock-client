import type { AudioSource } from 'expo-audio';

import type {
  AudioEffectCue,
  IAudioPlayer,
} from '@application/ports/audio-player';
import {
  type AudioSettings,
  DEFAULT_AUDIO_SETTINGS,
} from '@domain/settings/audio-settings';

import defeatSound from '../../../assets/sounds/defeat.wav';
import moveSound from '../../../assets/sounds/move.wav';
import musicTrack from '../../../assets/sounds/music.wav';
import victorySound from '../../../assets/sounds/victory.wav';

/** Minimal player handle used by `ExpoAudioPlayer`, injectable in tests. */
export interface NativeAudioHandle {
  loop: boolean;
  muted: boolean;
  volume: number;
  readonly playing: boolean;
  play(): void;
  pause(): void;
  seekTo(seconds: number): Promise<void>;
  remove(): void;
}

/** Factory creating a native player handle for a bundled audio source. */
export type CreateNativeAudioPlayer = (
  source: AudioSource,
) => NativeAudioHandle;

const MUSIC_VOLUME = 0.35;

const EFFECT_SOURCES: Readonly<Record<AudioEffectCue, AudioSource>> = {
  move: moveSound,
  victory: victorySound,
  defeat: defeatSound,
};

const EFFECT_CUES: readonly AudioEffectCue[] = ['move', 'victory', 'defeat'];

async function loadExpoAudioFactory(): Promise<CreateNativeAudioPlayer | null> {
  try {
    const expoAudio = await import('expo-audio');
    return (source) => expoAudio.createAudioPlayer(source);
  } catch {
    return null;
  }
}

/**
 * Adapter (`IAudioPlayer`, RF-18, HU05): manages looping background music and
 * short sound effects through `expo-audio`. Lazily loads the native module so
 * importing the composition root in Node tests never touches native bridges.
 */
export class ExpoAudioPlayer implements IAudioPlayer {
  private settings: AudioSettings = DEFAULT_AUDIO_SETTINGS;
  private initialized = false;
  private disposed = false;
  private initPromise: Promise<void> | null = null;
  private musicPlayer: NativeAudioHandle | null = null;
  private readonly effectPlayers = new Map<AudioEffectCue, NativeAudioHandle>();

  constructor(
    private readonly loadFactory: () => Promise<CreateNativeAudioPlayer | null> = loadExpoAudioFactory,
  ) {}

  applySettings(settings: AudioSettings): void {
    this.settings = settings;
    if (this.disposed) return;
    if (this.initialized) {
      this.syncPlayers();
      return;
    }
    void this.ensureInitialized().then(() => {
      if (!this.disposed) this.syncPlayers();
    });
  }

  playEffect(cue: AudioEffectCue): void {
    if (this.disposed || !this.settings.soundEffectsEnabled) return;
    if (this.initialized) {
      this.triggerCue(cue);
      return;
    }
    void this.ensureInitialized().then(() => {
      if (!this.disposed && this.settings.soundEffectsEnabled) {
        this.triggerCue(cue);
      }
    });
  }

  dispose(): void {
    this.disposed = true;
    this.releaseHandles();
  }

  private ensureInitialized(): Promise<void> {
    if (this.initialized || this.disposed) return Promise.resolve();
    this.initPromise ??= this.initialize().finally(() => {
      this.initPromise = null;
    });
    return this.initPromise;
  }

  private async initialize(): Promise<void> {
    const createPlayer = await this.loadFactory();
    if (createPlayer === null || this.disposed) {
      this.initialized = true;
      return;
    }
    try {
      this.musicPlayer = createPlayer(musicTrack);
      for (const cue of EFFECT_CUES) {
        this.effectPlayers.set(cue, createPlayer(EFFECT_SOURCES[cue]));
      }
      if (this.disposed) {
        this.releaseHandles();
      }
    } catch {
      this.releaseHandles();
    }
    this.initialized = true;
  }

  private syncPlayers(): void {
    if (this.musicPlayer !== null) {
      this.musicPlayer.loop = true;
      this.musicPlayer.volume = MUSIC_VOLUME;
      this.musicPlayer.muted = !this.settings.musicEnabled;
      if (this.settings.musicEnabled) {
        if (!this.musicPlayer.playing) this.musicPlayer.play();
      } else if (this.musicPlayer.playing) {
        this.musicPlayer.pause();
      }
    }
    for (const player of this.effectPlayers.values()) {
      player.muted = !this.settings.soundEffectsEnabled;
    }
  }

  private triggerCue(cue: AudioEffectCue): void {
    const player = this.effectPlayers.get(cue);
    if (player === undefined) return;
    player.muted = false;
    void player
      .seekTo(0)
      .then(() => {
        if (!this.disposed && this.settings.soundEffectsEnabled) {
          player.play();
        }
      })
      .catch(() => undefined);
  }

  private releaseHandles(): void {
    this.musicPlayer?.remove();
    this.musicPlayer = null;
    for (const player of this.effectPlayers.values()) {
      player.remove();
    }
    this.effectPlayers.clear();
  }
}
