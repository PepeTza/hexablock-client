import { DEFAULT_PLACEMENT_HAPTICS_ENABLED } from '@domain/settings/audio-settings';

import { Either } from '../common/either';
import type { IHapticsSettingStore } from '../ports/haptics-setting-store';
import type { AsyncCommandService } from './use-case';

/** Ports injected into `LoadPlacementHapticsUseCase` (DIP). */
export interface LoadPlacementHapticsDeps {
  readonly settings: Pick<IHapticsSettingStore, 'load' | 'save'>;
  /** One-time read from the legacy storage key so existing players keep their choice. */
  readonly legacyRead?: () => Promise<boolean | null>;
}

/**
 * CU-09 startup: loads the stored placement vibration preference, migrating
 * a legacy preference once if the settings table has none yet, or falls back
 * to `DEFAULT_PLACEMENT_HAPTICS_ENABLED`.
 */
export class LoadPlacementHapticsUseCase implements AsyncCommandService<
  void,
  boolean
> {
  constructor(private readonly deps: LoadPlacementHapticsDeps) {}

  async execute(): Promise<Either<Error, boolean>> {
    const stored = await this.deps.settings.load();
    if (stored !== null) return Either.right(stored);

    if (this.deps.legacyRead !== undefined) {
      const legacy = await this.deps.legacyRead().catch(() => null);
      if (legacy !== null) {
        await this.deps.settings.save(legacy).catch(() => undefined);
        return Either.right(legacy);
      }
    }
    return Either.right(DEFAULT_PLACEMENT_HAPTICS_ENABLED);
  }
}

/** Command handled by `UpdatePlacementHapticsUseCase` (CU-09). */
export interface UpdatePlacementHapticsCommand {
  readonly enabled: boolean;
}

/** Ports injected into `UpdatePlacementHapticsUseCase` (DIP). */
export interface UpdatePlacementHapticsDeps {
  readonly settings: Pick<IHapticsSettingStore, 'save'>;
}

/**
 * CU-09 change settings: persists the placement vibration toggle on the
 * device (RN-41).
 */
export class UpdatePlacementHapticsUseCase implements AsyncCommandService<
  UpdatePlacementHapticsCommand,
  boolean
> {
  constructor(private readonly deps: UpdatePlacementHapticsDeps) {}

  async execute(
    command: UpdatePlacementHapticsCommand,
  ): Promise<Either<Error, boolean>> {
    await this.deps.settings.save(command.enabled);
    return Either.right(command.enabled);
  }
}
