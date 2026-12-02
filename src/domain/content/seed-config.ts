import type { GameId } from '../progress/player-progress';

/** How a game's seed is chosen when a session starts (RN-05, D-15). */
export type SeedMode = 'random' | 'fixed';

/**
 * Value object / Entity data: seed configuration for a variant or a Hexa Sort
 * level (RN-05, docs/domain-model.md). The discriminated union enforces the
 * invariant at compile time: when `mode` is `'fixed'`, a `value` is required.
 */
export type SeedConfig =
  | { readonly mode: 'random' }
  | { readonly mode: 'fixed'; readonly value: number };
/** Range of the unsigned 32-bit seeds in the seed configuration contract. */
export function isSeedValue(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= 0xffffffff
  );
}

/**
 * Where an admin configures a variant's seed (RN-05, D-15): nowhere when the
 * variant uses no seed (Hexa Fit), once for every game when it has no levels
 * (Hexa Lines, Hexa Merge), or once per level when it is level-based (Hexa
 * Sort). Derived from what the variant's factory declares, so no list of
 * variants is kept anywhere (RNF-01, #242).
 */
export type SeedScope = 'none' | 'game' | 'level';

/** What a variant declares about its seed and its levels (`IVariantFactory`). */
export interface SeedUsage {
  readonly usesSeed: boolean;
  readonly usesLevels: boolean;
}

/**
 * A variant as the seed configuration sees it: its id and what its factory
 * declares (`IVariantFactory` fits it as it is).
 */
export interface VariantSeedUsage extends SeedUsage {
  readonly gameId: GameId;
}

/** The `SeedScope` of a variant from its `usesSeed` and `usesLevels`. */
export function seedScopeOf({ usesSeed, usesLevels }: SeedUsage): SeedScope {
  if (!usesSeed) return 'none';
  return usesLevels ? 'level' : 'game';
}
