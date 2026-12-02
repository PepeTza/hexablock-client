import {
  seedScopeOf,
  type VariantSeedUsage,
} from '@domain/content/seed-config';

import { Either } from '../common/either';
import type { ISeedConfigRepository } from '../ports/seed-config-repository';
import type { AsyncCommandService } from './use-case';

export interface LoadFixedSeedInput {
  readonly variant: VariantSeedUsage;
  /** The level being started, for a variant whose seeds are per level. */
  readonly levelId?: string;
}

/**
 * The seed the admin fixed for the game or the level about to start (RN-05,
 * D-15), or `undefined` for a random seed. Where to look follows the
 * variant's `SeedScope`, so it needs no list of variants (#242): nowhere for
 * a variant without a seed, the variant's entry for one with a single seed,
 * and the level's entry for one with a seed per level. The one place of this
 * rule: `LoadFixedSeedUseCase` and `StartGameUseCase` both call it.
 */
export async function findFixedSeed(
  seedConfigs: ISeedConfigRepository,
  { variant, levelId }: LoadFixedSeedInput,
): Promise<number | undefined> {
  const scope = seedScopeOf(variant);
  if (scope === 'none' || (scope === 'level' && levelId === undefined)) {
    return undefined;
  }
  const config = await seedConfigs.findSeedConfig(
    variant.gameId,
    scope === 'level' ? levelId : undefined,
  );
  return config?.mode === 'fixed' ? config.value : undefined;
}

/**
 * Query (CU-01 step 4): the fixed seed of a game or a level from the
 * downloaded seed configuration (`findFixedSeed`), or `undefined` when the
 * game should draw a random one.
 */
export class LoadFixedSeedUseCase implements AsyncCommandService<
  LoadFixedSeedInput,
  number | undefined
> {
  constructor(private readonly seedConfigs: ISeedConfigRepository) {}

  async execute(
    input: LoadFixedSeedInput,
  ): Promise<Either<Error, number | undefined>> {
    return Either.right(await findFixedSeed(this.seedConfigs, input));
  }
}
