import { Either } from '@application/common/either';
import type {
  IAdminSeedConfigRepository,
  SeedSettingsEntry,
  SeedSettingsError,
  SeedTarget,
} from '@application/ports/admin-seed-config-repository';
import type { ISeedConfigRepository } from '@application/ports/seed-config-repository';
import type { VariantSeedUsage } from '@domain/content/seed-config';
import type { SeedConfig } from '@domain/content/seed-config';
import type { GameId } from '@domain/progress/player-progress';

/**
 * Object Mother for the admin seed settings (CU-18): variants described only
 * by what their factory declares, so no test depends on the app's variants.
 */

/** Like Hexa Lines or Hexa Merge: one seed for every game. */
export const A_VARIANT_WITH_ONE_SEED: VariantSeedUsage = {
  gameId: 'endless-game',
  usesSeed: true,
  usesLevels: false,
};

/** Like Hexa Sort: level-based, one seed per level. */
export const A_VARIANT_WITH_A_SEED_PER_LEVEL: VariantSeedUsage = {
  gameId: 'level-game',
  usesSeed: true,
  usesLevels: true,
};

/** Like Hexa Fit: level-based, without randomness. */
export const A_VARIANT_WITHOUT_SEED: VariantSeedUsage = {
  gameId: 'seedless-game',
  usesSeed: false,
  usesLevels: true,
};

export const THE_VARIANTS: readonly VariantSeedUsage[] = [
  A_VARIANT_WITH_ONE_SEED,
  A_VARIANT_WITH_A_SEED_PER_LEVEL,
  A_VARIANT_WITHOUT_SEED,
];

/** Fake of the admin seed port: answers what it is told and records saves. */
export class FakeAdminSeedConfigRepository implements IAdminSeedConfigRepository {
  readonly reads: GameId[] = [];
  readonly saves: { target: SeedTarget; config: SeedConfig }[] = [];
  entries: readonly SeedSettingsEntry[] = [];
  saveError: SeedSettingsError | null = null;

  read(
    gameId: GameId,
  ): Promise<Either<SeedSettingsError, readonly SeedSettingsEntry[]>> {
    this.reads.push(gameId);
    return Promise.resolve(Either.right(this.entries));
  }

  save(
    target: SeedTarget,
    config: SeedConfig,
  ): Promise<Either<SeedSettingsError, void>> {
    if (this.saveError !== null)
      return Promise.resolve(Either.left(this.saveError));
    this.saves.push({ target, config });
    return Promise.resolve(Either.right(undefined));
  }
}

/** Fake of the downloaded seed configuration: entries by game and level. */
export class FakeSeedConfigRepository implements ISeedConfigRepository {
  readonly lookups: { gameId: GameId; levelId?: string }[] = [];
  private readonly configs = new Map<string, SeedConfig>();

  /** Stores `config` for the variant, or for one of its levels. */
  with(gameId: GameId, config: SeedConfig, levelId?: string): this {
    this.configs.set(FakeSeedConfigRepository.key(gameId, levelId), config);
    return this;
  }

  findSeedConfig(gameId: GameId, levelId?: string): Promise<SeedConfig | null> {
    this.lookups.push(levelId === undefined ? { gameId } : { gameId, levelId });
    return Promise.resolve(
      this.configs.get(FakeSeedConfigRepository.key(gameId, levelId)) ?? null,
    );
  }

  private static key(gameId: GameId, levelId: string | undefined): string {
    return `${gameId}\0${levelId ?? ''}`;
  }
}
