import type { VariantSeedUsage } from '@domain/content/seed-config';
import type { GameId } from '@domain/progress/player-progress';

/** Which of the Mother's variants a test plays with. */
export type SeedVariantKind = 'one-seed' | 'seed-per-level' | 'no-seed';

/**
 * Object Mother (test data): a variant described only by what its factory
 * declares about seeds (D-15), so no test depends on the app's variants.
 * Every actor goes through `build`, which refuses a variant without an id.
 */
export class SeedVariantMother {
  /** The variant of the given kind, for a Testing API that records a kind. */
  static of(kind: SeedVariantKind): VariantSeedUsage {
    switch (kind) {
      case 'one-seed':
        return SeedVariantMother.aVariantWithOneSeed();
      case 'seed-per-level':
        return SeedVariantMother.aVariantWithASeedPerLevel();
      case 'no-seed':
        return SeedVariantMother.aVariantWithoutSeed();
    }
  }

  /** Like Hexa Lines or Hexa Merge: one seed for every game. */
  static aVariantWithOneSeed(): VariantSeedUsage {
    return SeedVariantMother.build('endless-game', true, false);
  }

  /** Like Hexa Sort: level-based, one seed per level. */
  static aVariantWithASeedPerLevel(): VariantSeedUsage {
    return SeedVariantMother.build('level-game', true, true);
  }

  /** Like Hexa Fit: level-based, without randomness. */
  static aVariantWithoutSeed(): VariantSeedUsage {
    return SeedVariantMother.build('seedless-game', false, true);
  }

  /** The three kinds above, as the app registers its variants. */
  static theVariants(): readonly VariantSeedUsage[] {
    return [
      SeedVariantMother.aVariantWithOneSeed(),
      SeedVariantMother.aVariantWithASeedPerLevel(),
      SeedVariantMother.aVariantWithoutSeed(),
    ];
  }

  private static build(
    gameId: GameId,
    usesSeed: boolean,
    usesLevels: boolean,
  ): VariantSeedUsage {
    if (gameId.trim() === '') {
      throw new Error('SeedVariantMother: refused a variant without an id');
    }
    return { gameId, usesSeed, usesLevels };
  }
}
