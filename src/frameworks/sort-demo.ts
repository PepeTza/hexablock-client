import { HexCoord } from '@domain/engine/hex/hex-coord';
import type { HexSortSpec } from '@domain/variants/hexa-sort/hex-sort-game';

/**
 * The board of the Hexa Sort demo on the main menu (D-31): radius 2 (19
 * cells), three colours and a few stacks to build on, won with three goals
 * (RN-24). Only the menu demo uses it; games start from the bundled or
 * downloaded levels (#89). Values follow the level spec v1 ranges
 * (`docs/rules/hexa-sort.md`).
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
