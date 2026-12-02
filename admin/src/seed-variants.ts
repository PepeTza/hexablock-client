import type { SeededVariant } from '@application/use-cases/seed-settings';

/** A variant as the seed settings screen lists it. */
export interface SeedVariantOption extends SeededVariant {
  readonly name: string;
}

/**
 * The panel's configuration of the variants (D-19): what each variant's
 * factory declares about seeds and levels (`IVariantFactory.usesSeed`,
 * `usesLevels`). The seed settings derive from it which games have a seed
 * and whether it is set per level (`SeedScope`, D-15), so a fifth variant is
 * one more entry here, not a new branch in the screen or the HTTP adapter.
 */
export const PANEL_VARIANTS: readonly SeedVariantOption[] = [
  {
    gameId: 'hexa-lines',
    name: 'Hexa Lines',
    usesSeed: true,
    usesLevels: false,
  },
  { gameId: 'hexa-fit', name: 'Hexa Fit', usesSeed: false, usesLevels: true },
  { gameId: 'hexa-sort', name: 'Hexa Sort', usesSeed: true, usesLevels: true },
  {
    gameId: 'hexa-merge',
    name: 'Hexa Merge',
    usesSeed: true,
    usesLevels: false,
  },
];
