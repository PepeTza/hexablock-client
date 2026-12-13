import type { CreateNativeAudioPlayer } from '@frameworks/audio/expo-audio-player';

import {
  AndroidLikeAudioHandle,
  FakeNativeAudioHandle,
} from './fake-native-audio-handle';

export interface NativeAudioOptions {
  readonly android?: boolean;
  /** The 1-based number of the player whose creation throws. */
  readonly failingHandle?: number;
}

/** Fake: the native module that creates audio players. It keeps every one. */
export class ScriptedNativeAudioFactory {
  private readonly created: FakeNativeAudioHandle[] = [];

  constructor(private readonly options: NativeAudioOptions = {}) {}

  readonly create: CreateNativeAudioPlayer = () => {
    if (this.created.length + 1 === this.options.failingHandle) {
      throw new Error('native player could not be created');
    }
    const handle = this.options.android
      ? new AndroidLikeAudioHandle()
      : new FakeNativeAudioHandle();
    this.created.push(handle);
    return handle;
  };

  handles(): readonly FakeNativeAudioHandle[] {
    return this.created;
  }
}
