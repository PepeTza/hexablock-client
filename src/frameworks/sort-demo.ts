import type { LevelDefinition } from '@domain/content/level-definition';
import type { IVariantFactory } from '@domain/engine/game/variant-factory';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import {
  createHexSortGame,
  type HexSortSpec,
} from '@domain/variants/hexa-sort/hex-sort-game';
import { SortProgressModel } from '@domain/variants/hexa-sort/sort-progress-model';

/** Temporary offline fixture until the 10 bundled levels arrive (#89). */
export const SORT_DEMO_ID = 'sort-demo';

/** Bundled demo level entry so Level Selection can launch Hexa Sort. */
export const SORT_DEMO_LEVEL: LevelDefinition = {
  id: SORT_DEMO_ID,
  gameId: 'hexa-sort',
  order: 1,
  schemaVersion: 1,
  publishedAt: '2026-11-29T00:00:00Z',
  spec: {},
};

/**
 * The demo board: radius 2 (19 cells), three colours and a few stacks to
 * build on, won with three goals (RN-24). Values follow the level spec v1
 * ranges (`docs/rules/hexa-sort.md`).
 */
export const SORT_DEMO_SPEC: HexSortSpec = {
  radius: 2,
  initialStacks: [
    { cell: new HexCoord(0, -2), chips: [0, 0, 0] },
    { cell: new HexCoord(2, -1), chips: [1, 1] },
    { cell: new HexCoord(-2, 2), chips: [2, 2, 2] },
    { cell: new HexCoord(-1, 0), chips: [1, 0, 0] },
  ],
  tray: { colors: 3, minHeight: 2, maxHeight: 4, maxColorsPerStack: 2 },
  goalTarget: 3,
};

/** A random seed per game until Hexa Sort reads its level seed (RN-05). */
const randomSeed = (): number => Date.now() >>> 0;

export const SORT_DEMO_FACTORY = {
  gameId: 'hexa-sort',
  usesSeed: true,
  usesLevels: true,
  createEngine: ({ seed }) =>
    createHexSortGame(seed ?? randomSeed(), SORT_DEMO_SPEC),
  // The demo is the only level, so nothing unlocks after it.
  createProgressModel: () => new SortProgressModel(() => null),
} satisfies IVariantFactory;
