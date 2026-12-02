import { HexCoord } from '@domain/engine/hex/hex-coord';
import type { PlaceStackMove } from '@domain/variants/hexa-sort/sort-game';

import type { DemoScript } from '../demo/demo-replay';

const at = (q: number, r: number): PlaceStackMove<HexCoord> => ({
  cell: new HexCoord(q, r),
});

/**
 * The Hexa Sort demo of the main menu (#118): eight stacks placed. Written
 * for the temporary `SORT_DEMO_SPEC` level: record it again when #89
 * bundles the real levels (the composition-root test fails until then).
 */
export const SORT_DEMO_SCRIPT: DemoScript<PlaceStackMove<HexCoord>> = {
  seed: 11,
  moves: [
    at(0, 0),
    at(1, 0),
    at(0, 1),
    at(0, 0),
    at(-1, 1),
    at(-1, 1),
    at(-1, 0),
    at(-1, 0),
  ],
};
