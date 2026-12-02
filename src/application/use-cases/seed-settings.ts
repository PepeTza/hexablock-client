import {
  isSeedValue,
  type SeedConfig,
  type SeedScope,
  seedScopeOf,
  type SeedUsage,
} from '@domain/content/seed-config';
import type { GameId } from '@domain/progress/player-progress';

import { Either } from '../common/either';
import {
  SeedSettingsError,
  type IAdminSeedConfigRepository,
  type SeedSettingsEntry,
  type SeedTarget,
} from '../ports/admin-seed-config-repository';
import type { AsyncCommandService } from './use-case';

/**
 * A variant as the seed settings see it: its id and what its factory declares
 * about seeds and levels (`IVariantFactory` fits it as it is).
 */
export interface SeededVariant extends SeedUsage {
  readonly gameId: GameId;
}

export interface LoadSeedConfigsInput {
  readonly gameId: GameId;
}

export interface SaveSeedConfigInput {
  readonly target: SeedTarget;
  readonly config: SeedConfig;
}

/** The variant's `SeedScope`; `'none'` for a game that is not in `variants`. */
function scopeOf(
  variants: readonly SeededVariant[],
  gameId: GameId,
): SeedScope {
  const variant = variants.find((each) => each.gameId === gameId);
  return variant === undefined ? 'none' : seedScopeOf(variant);
}

function invalid(message: string): Promise<Either<SeedSettingsError, never>> {
  return Promise.resolve(
    Either.left(new SeedSettingsError('invalid-input', message)),
  );
}

const NO_SEED = 'This game has no seed settings.';

/**
 * Read the configured mode before editing a game or a level (CU-18). Only a
 * variant that uses a seed has settings (`SeedScope`, D-15).
 * `execute` declares `SeedSettingsError`, narrower than the `Error` of
 * `AsyncCommandService`, so callers holding this class keep its `code` (D-23).
 */
export class LoadSeedConfigsUseCase implements AsyncCommandService<
  LoadSeedConfigsInput,
  readonly SeedSettingsEntry[]
> {
  constructor(
    private readonly repository: Pick<IAdminSeedConfigRepository, 'read'>,
    private readonly variants: readonly SeededVariant[],
  ) {}

  execute({
    gameId,
  }: LoadSeedConfigsInput): Promise<
    Either<SeedSettingsError, readonly SeedSettingsEntry[]>
  > {
    if (scopeOf(this.variants, gameId) === 'none') return invalid(NO_SEED);
    return this.repository.read(gameId);
  }
}

/**
 * Validate the requested configuration before passing it to the admin port
 * (CU-18): the variant uses a seed, a level is named exactly when its seeds
 * are per level (D-15), and a fixed value is an unsigned 32-bit integer.
 * Like `LoadSeedConfigsUseCase`, `execute` keeps `SeedSettingsError`.
 */
export class SaveSeedConfigUseCase implements AsyncCommandService<
  SaveSeedConfigInput,
  void
> {
  constructor(
    private readonly repository: Pick<IAdminSeedConfigRepository, 'save'>,
    private readonly variants: readonly SeededVariant[],
  ) {}

  execute({
    target,
    config,
  }: SaveSeedConfigInput): Promise<Either<SeedSettingsError, void>> {
    const scope = scopeOf(this.variants, target.gameId);
    if (scope === 'none') return invalid(NO_SEED);
    if (scope === 'level' && (target.levelId ?? '').trim().length === 0) {
      return invalid('Choose a level.');
    }
    if (scope === 'game' && target.levelId !== undefined) {
      return invalid('This game has one seed for every game, not per level.');
    }
    if (config.mode === 'fixed' && !isSeedValue(config.value)) {
      return invalid('Use an integer seed between 0 and 4294967295.');
    }
    return this.repository.save(target, config);
  }
}
