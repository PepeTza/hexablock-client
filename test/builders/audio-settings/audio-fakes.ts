import type { IAudioPlayer } from '@application/ports/audio-player';
import type { IAudioSettingsStore } from '@application/ports/audio-settings-store';
import type { IHapticsSettingStore } from '@application/ports/haptics-setting-store';
import type { AudioSettings } from '@domain/settings/audio-settings';

/** Fake: the audio settings stored on the phone, kept in memory. */
export class InMemoryAudioSettingsStore implements IAudioSettingsStore {
  private settings: AudioSettings | null = null;
  private saveError: Error | null = null;

  /** Settings that were already stored before the test. */
  holding(settings: AudioSettings): void {
    this.settings = settings;
  }

  failSavingWith(error: Error): void {
    this.saveError = error;
  }

  load(): Promise<AudioSettings | null> {
    return Promise.resolve(this.settings);
  }

  save(settings: AudioSettings): Promise<void> {
    if (this.saveError !== null) return Promise.reject(this.saveError);
    this.settings = settings;
    return Promise.resolve();
  }

  stored(): AudioSettings | null {
    return this.settings;
  }
}

/** Fake: a player without native audio that keeps the settings it applies. */
export class RecordingAudioPlayer implements IAudioPlayer {
  private settings: AudioSettings | null = null;

  applySettings(settings: AudioSettings): void {
    this.settings = settings;
  }

  playEffect(): void {}

  dispose(): void {}

  /** The settings in force, or `null` when none was ever applied. */
  current(): AudioSettings | null {
    return this.settings;
  }
}

/** Fake: the placement vibration setting stored on the phone, kept in memory. */
export class InMemoryHapticsSettingStore implements IHapticsSettingStore {
  private saveError: Error | null = null;

  constructor(private enabled: boolean | null = null) {}

  failSavingWith(error: Error): void {
    this.saveError = error;
  }

  load(): Promise<boolean | null> {
    return Promise.resolve(this.enabled);
  }

  save(enabled: boolean): Promise<void> {
    if (this.saveError !== null) return Promise.reject(this.saveError);
    this.enabled = enabled;
    return Promise.resolve();
  }

  stored(): boolean | null {
    return this.enabled;
  }
}
