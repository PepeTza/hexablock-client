import { HexCoord } from '@domain/engine/hex/hex-coord';
import type { PlacePieceMove } from '@domain/variants/hexa-lines/lines-game';

import type { DemoScript } from '../demo/demo-replay';

const place = (slot: number, q: number, r: number): PlacePieceMove => ({
  slot,
  anchor: new HexCoord(q, r),
});

/** The Hexa Lines demo of the main menu (#118): eight pieces placed. */
export const LINES_DEMO_SCRIPT: DemoScript<PlacePieceMove> = {
  seed: 11,
  moves: [
    place(0, 0, 0),
    place(1, -1, 2),
    place(2, 0, -1),
    place(0, -2, 1),
    place(1, 3, 0),
    place(2, 1, -3),
    place(0, 1, -1),
    place(2, 0, 3),
  ],
};
