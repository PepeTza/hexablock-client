import { HexCoord } from '@domain/engine/hex/hex-coord';
import type { PlaceStackMove } from '@domain/variants/hexa-sort/sort-game';

import type { DemoScript } from '../demo/demo-replay';

const at = (q: number, r: number): PlaceStackMove<HexCoord> => ({
  cell: new HexCoord(q, r),
});

/**
 * The Hexa Sort demo of the main menu (#118): eight stacks placed on the
 * menu's own demo board (`SORT_DEMO_SPEC`), not on a bundled level; the
 * composition-root test replays it, so a changed board fails there first.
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
