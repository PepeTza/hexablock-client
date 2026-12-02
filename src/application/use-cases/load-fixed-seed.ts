import { seedScopeOf } from '@domain/content/seed-config';

import { Either } from '../common/either';
import type { ISeedConfigRepository } from '../ports/seed-config-repository';
import type { SeededVariant } from './seed-settings';
import type { AsyncCommandService } from './use-case';

export interface LoadFixedSeedInput {
  readonly variant: SeededVariant;
  /** The level being started, for a variant whose seeds are per level. */
  readonly levelId?: string;
}

/**
 * Query (CU-01 step 4, RN-05, D-15): the seed the admin fixed for the game or
 * the level about to start, from the downloaded seed configuration, or
 * `undefined` when the game should use a random seed. Where to look follows
 * the variant's `SeedScope`, so it needs no list of variants (#242): nowhere
 * for a variant without a seed, the variant's entry for one with a single
 * seed, and the level's entry for one with a seed per level.
 */
export class LoadFixedSeedUseCase implements AsyncCommandService<
  LoadFixedSeedInput,
  number | undefined
> {
  constructor(private readonly seedConfigs: ISeedConfigRepository) {}

  async execute({
    variant,
    levelId,
  }: LoadFixedSeedInput): Promise<Either<Error, number | undefined>> {
    const scope = seedScopeOf(variant);
    if (scope === 'none' || (scope === 'level' && levelId === undefined)) {
      return Either.right(undefined);
    }
    const config = await this.seedConfigs.findSeedConfig(
      variant.gameId,
      scope === 'level' ? levelId : undefined,
    );
    return Either.right(config?.mode === 'fixed' ? config.value : undefined);
  }
}
