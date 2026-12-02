import {
  type AudioSettings,
  DEFAULT_AUDIO_SETTINGS,
} from '@domain/settings/audio-settings';

import { Either } from '../common/either';
import type { IAudioPlayer } from '../ports/audio-player';
import type { IAudioSettingsStore } from '../ports/audio-settings-store';
import type { AsyncCommandService } from './use-case';

/** Ports injected into `LoadAudioSettingsUseCase` (DIP). */
export interface LoadAudioSettingsDeps {
  readonly settings: Pick<IAudioSettingsStore, 'load'>;
  readonly audio: Pick<IAudioPlayer, 'applySettings'>;
}

/**
 * CU-09 A1, when the app opens: loads the stored sound-effect and music
 * toggles or falls back to `DEFAULT_AUDIO_SETTINGS` (both on), then applies
 * them to `IAudioPlayer` immediately.
 */
export class LoadAudioSettingsUseCase implements AsyncCommandService<
  void,
  AudioSettings
> {
  constructor(private readonly deps: LoadAudioSettingsDeps) {}

  async execute(): Promise<Either<Error, AudioSettings>> {
    const stored = await this.deps.settings.load();
    const active = stored ?? DEFAULT_AUDIO_SETTINGS;
    this.deps.audio.applySettings(active);
    return Either.right(active);
  }
}
