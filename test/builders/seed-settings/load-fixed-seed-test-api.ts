import type { Either } from '@application/common/either';
import { LoadFixedSeedUseCase } from '@application/use-cases/load-fixed-seed';
import type { SeedConfig } from '@domain/content/seed-config';

import { InMemorySeedConfigRepository } from '../fakes/in-memory-seed-config-repository';
import { SeedVariantMother, type SeedVariantKind } from './seed-variant-mother';

interface StoredSeed {
  readonly config: SeedConfig;
  readonly levelId?: string;
}

/**
 * Testing API: the fixed seed a game starts with, if any (CU-01 step 3,
 * D-15). `given` records the kind of variant from `SeedVariantMother` and
 * the seeds stored for it or its levels; `when` stores them in the
 * repository fake and loads the seed with `LoadFixedSeedUseCase`; `then`
 * checks the seed returned.
 */
export class LoadFixedSeedTestAPI {
  private kind: SeedVariantKind = 'one-seed';
  private readonly stored: StoredSeed[] = [];
  private outcome: Either<Error, number | undefined> | undefined;

  givenAVariantWithOneSeed(): this {
    this.kind = 'one-seed';
    return this;
  }

  givenAVariantWithASeedPerLevel(): this {
    this.kind = 'seed-per-level';
    return this;
  }

  givenAVariantWithoutSeed(): this {
    this.kind = 'no-seed';
    return this;
  }

  /** A seed stored for the whole variant, whatever its kind. */
  givenTheVariantFixesTheSeed(value: number): this {
    this.stored.push({ config: { mode: 'fixed', value } });
    return this;
  }

  givenTheVariantSeedIsRandom(): this {
    this.stored.push({ config: { mode: 'random' } });
    return this;
  }

  givenTheLevelFixesTheSeed(levelId: string, value: number): this {
    this.stored.push({ config: { mode: 'fixed', value }, levelId });
    return this;
  }

  /** Names the starting condition: no seed stored for the variant. */
  givenNoSeedIsStored(): this {
    return this;
  }

  async whenTheSeedIsLoaded(levelId?: string): Promise<this> {
    const variant = SeedVariantMother.of(this.kind);
    const seeds = new InMemorySeedConfigRepository();
    this.stored.forEach(({ config, levelId: level }) =>
      seeds.set(config, variant.gameId, level),
    );
    this.outcome = await new LoadFixedSeedUseCase(seeds).execute(
      levelId === undefined ? { variant } : { variant, levelId },
    );
    return this;
  }

  thenTheSeedIs(value: number): this {
    expect(this.seed()).toBe(value);
    return this;
  }

  /** The game then draws a random seed (CU-01 A3). */
  thenNoSeedIsReturned(): this {
    expect(this.seed()).toBeUndefined();
    return this;
  }

  private seed(): number | undefined {
    if (this.outcome === undefined) {
      throw new Error('LoadFixedSeedTestAPI: call whenTheSeedIsLoaded()');
    }
    return this.outcome.fold(
      (error) => {
        throw error;
      },
      (seed) => seed,
    );
  }
}
