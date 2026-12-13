import comboPiano1 from '../../../assets/sounds/combo-piano-1.mp3';
import comboPiano2 from '../../../assets/sounds/combo-piano-2.mp3';
import comboPiano3 from '../../../assets/sounds/combo-piano-3.mp3';
import comboPiano4 from '../../../assets/sounds/combo-piano-4.mp3';
import comboPiano5 from '../../../assets/sounds/combo-piano-5.mp3';
import comboPiano6 from '../../../assets/sounds/combo-piano-6.mp3';
import type { AudioSource } from 'expo-audio';

import type {
  AudioEffectCue,
  IAudioPlayer,
} from '@application/ports/audio-player';
import {
  type AudioSettings,
  DEFAULT_AUDIO_SETTINGS,
  DEFAULT_MUSIC_VOLUME,
} from '@domain/settings/audio-settings';

import newRecordSound from '../../../assets/sounds/new-record.mp3';
import sortChipLowSound from '../../../assets/sounds/sort-chip-low.mp3';
import sortChipMidSound from '../../../assets/sounds/sort-chip-mid.mp3';
import sortChipHighSound from '../../../assets/sounds/sort-chip-high.mp3';
import fitPlaceSound from '../../../assets/sounds/bubble-fit.mp3';
import defeatSound from '../../../assets/sounds/defeat.mp3';
import mergePopSound from '../../../assets/sounds/bubble-merge.mp3';
import moveSound from '../../../assets/sounds/bubble-place.mp3';
import musicTrack from '../../../assets/sounds/music.mp3';
import starOneSound from '../../../assets/sounds/star-one.mp3';
import starTwoSound from '../../../assets/sounds/star-two.mp3';
import starThreeSound from '../../../assets/sounds/star-three.mp3';
import victorySound from '../../../assets/sounds/victory.mp3';

import { initialCues } from './initial-cues';
import { createWebEffects } from './web-effects';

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

const EFFECT_SOURCES = new Map<AudioEffectCue, number>([
  ['move', moveSound],
  ['victory', victorySound],
  ['defeat', defeatSound],
  ['star-one', starOneSound],
  ['star-two', starTwoSound],
  ['star-three', starThreeSound],
  ['new-record', newRecordSound],
  ['sort-chip-low', sortChipLowSound],
  ['sort-chip-mid', sortChipMidSound],
  ['sort-chip-high', sortChipHighSound],
  ['fit-place', fitPlaceSound],
  ['merge-pop', mergePopSound],
  ['combo-piano-1', comboPiano1],
  ['combo-piano-2', comboPiano2],
  ['combo-piano-3', comboPiano3],
  ['combo-piano-4', comboPiano4],
  ['combo-piano-5', comboPiano5],
  ['combo-piano-6', comboPiano6],
]);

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
  private readonly webEffects = createWebEffects(EFFECT_SOURCES);
  private effectFactory: CreateNativeAudioPlayer | null = null;
  private musicPlayer: NativeAudioHandle | null = null;
  private readonly effectPlayers = new Map<AudioEffectCue, NativeAudioHandle>();

  constructor(
    private readonly loadFactory: () => Promise<CreateNativeAudioPlayer | null> = loadExpoAudioFactory,
  ) {}

  applySettings(settings: AudioSettings): void {
    this.settings = settings;
    if (this.disposed) return;
    this.webEffects?.applySettings(settings);
    if (this.initialized) {
      this.syncPlayers();
      return;
    }
    void this.ensureInitialized().then(() => {
      if (!this.disposed) this.syncPlayers();
    });
  }

  playEffect(cue: AudioEffectCue): void {
    if (this.disposed || !this.effectsAudible) return;
    if (this.webEffects) {
      this.webEffects.play(cue);
      return;
    }
    if (this.initialized) {
      this.triggerCue(cue);
      return;
    }
    void this.ensureInitialized().then(() => {
      if (!this.disposed && this.effectsAudible) {
        this.triggerCue(cue);
      }
    });
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.webEffects?.dispose();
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
      if (this.webEffects === null) this.effectFactory = createPlayer;
      if (this.disposed) {
        this.releaseHandles();
      }
    } catch {
      this.releaseHandles();
    }
    this.initialized = true;
  }

  private syncPlayers(): void {
    // Start playback only after all required native players are ready.
    if (this.effectsAudible && this.effectFactory) {
      for (const cue of initialCues) {
        if (this.effectFor(cue) === undefined) {
          this.releaseHandles();
          return;
        }
      }
    }
    if (this.musicPlayer !== null) {
      this.musicPlayer.loop = true;
      const volume = this.settings.musicVolume ?? DEFAULT_MUSIC_VOLUME;
      const muted = !this.settings.musicEnabled;
      if (this.musicPlayer.muted !== muted) this.musicPlayer.muted = muted;
      this.musicPlayer.volume = volume / 100;
      if (this.settings.musicEnabled && volume > 0) {
        if (!this.musicPlayer.playing) this.musicPlayer.play();
      } else if (this.musicPlayer.playing) {
        this.musicPlayer.pause();
      }
    }
    for (const player of this.effectPlayers.values()) {
      const muted = !this.settings.soundEffectsEnabled;
      if (player.muted !== muted) player.muted = muted;
      if (this.settings.soundEffectsEnabled)
        player.volume = (this.settings.effectsVolume ?? 100) / 100;
    }
  }

  private get effectsAudible(): boolean {
    return (
      this.settings.soundEffectsEnabled &&
      (this.settings.effectsVolume ?? 100) > 0
    );
  }

  private effectFor(cue: AudioEffectCue): NativeAudioHandle | undefined {
    const existing = this.effectPlayers.get(cue);
    if (existing || !this.effectFactory) return existing;
    const source = EFFECT_SOURCES.get(cue);
    if (source === undefined) return undefined;
    try {
      const player = this.effectFactory(source);
      this.effectPlayers.set(cue, player);
      return player;
    } catch {
      // Optional cues can fail independently after startup.
      return undefined;
    }
  }

  private triggerCue(cue: AudioEffectCue): void {
    const player = this.effectFor(cue);
    if (player === undefined) return;
    void player
      .seekTo(0)
      .then(() => {
        if (!this.disposed && this.effectsAudible) {
          player.volume = (this.settings.effectsVolume ?? 100) / 100;
          player.play();
        }
      })
      .catch(() => undefined);
  }

  private releaseHandles(): void {
    this.effectFactory = null;
    this.musicPlayer?.remove();
    this.musicPlayer = null;
    for (const player of this.effectPlayers.values()) {
      player.remove();
    }
    this.effectPlayers.clear();
  }
}
