import type { ISeedConfigRepository } from '@application/ports/seed-config-repository';
import type { VariantSeedUsage } from '@domain/content/seed-config';
import type { SeedConfig } from '@domain/content/seed-config';
import type { GameId } from '@domain/progress/player-progress';

/**
 * The seed variant and fake that `composition-root.test.ts` still reads. The
 * use case tests use `seed-settings/`; the frameworks migration removes this
 * file (#281).
 */

/** Like Hexa Sort: level-based, one seed per level. */
export const A_VARIANT_WITH_A_SEED_PER_LEVEL: VariantSeedUsage = {
  gameId: 'level-game',
  usesSeed: true,
  usesLevels: true,
};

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
