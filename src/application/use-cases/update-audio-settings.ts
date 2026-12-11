import type { AudioSettings } from '@domain/settings/audio-settings';
import type { AudioSettingsChanged } from '@domain/settings/settings-events';

import { Either } from '../common/either';
import type { IAudioPlayer } from '../ports/audio-player';
import type { IAudioSettingsStore } from '../ports/audio-settings-store';
import type { IEventBus } from '../ports/event-bus';
import type { AsyncCommandService } from './use-case';

/** The updated sound-effect and music toggles chosen in settings (CU-09). */
export type UpdateAudioSettingsCommand = AudioSettings;

/** Ports injected into `UpdateAudioSettingsUseCase` (DIP). */
export interface UpdateAudioSettingsDeps {
  readonly settings: Pick<IAudioSettingsStore, 'save'>;
  readonly audio: Pick<IAudioPlayer, 'applySettings'>;
  readonly events: IEventBus;
}

/**
 * CU-09 change settings, for sound effects and music (HU05): persists the new
 * toggles on the device (never synced, RN-41), applies them to `IAudioPlayer`
 * immediately, and publishes `AudioSettingsChanged` (Observer).
 */
export class UpdateAudioSettingsUseCase implements AsyncCommandService<
  UpdateAudioSettingsCommand,
  AudioSettings
> {
  constructor(private readonly deps: UpdateAudioSettingsDeps) {}

  async execute(
    command: UpdateAudioSettingsCommand,
  ): Promise<Either<Error, AudioSettings>> {
    const next: AudioSettings = {
      soundEffectsEnabled: command.soundEffectsEnabled,
      musicEnabled: command.musicEnabled,
      ...(command.effectsVolume === undefined
        ? {}
        : { effectsVolume: command.effectsVolume }),
      ...(command.musicVolume === undefined
        ? {}
        : { musicVolume: command.musicVolume }),
    };
    if (
      next.musicVolume !== undefined &&
      (!Number.isInteger(next.musicVolume) ||
        next.musicVolume < 0 ||
        next.musicVolume > 100)
    ) {
      return Either.left(
        new RangeError('Music volume must be an integer from 0 to 100'),
      );
    }
    if (
      next.effectsVolume !== undefined &&
      (!Number.isInteger(next.effectsVolume) ||
        next.effectsVolume < 0 ||
        next.effectsVolume > 100)
    ) {
      return Either.left(
        new RangeError('Effects volume must be an integer from 0 to 100'),
      );
    }
    await this.deps.settings.save(next);
    this.deps.audio.applySettings(next);
    const changed: AudioSettingsChanged = {
      type: 'AudioSettingsChanged',
      settings: next,
    };
    this.deps.events.publish(changed);
    return Either.right(next);
  }
}
