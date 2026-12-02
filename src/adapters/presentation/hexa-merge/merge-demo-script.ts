import { HexDirection } from '@domain/engine/hex/hex-geometry';
import type { SlideMove } from '@domain/variants/hexa-merge/slide-tiles';

import type { DemoScript } from '../demo/demo-replay';

const { EAST, SOUTH_WEST, NORTH_WEST } = HexDirection;

/** The Hexa Merge demo of the main menu (#118): ten slides, a few merges. */
export const MERGE_DEMO_SCRIPT: DemoScript<SlideMove> = {
  seed: 11,
  moves: [
    EAST,
    SOUTH_WEST,
    NORTH_WEST,
    EAST,
    SOUTH_WEST,
    NORTH_WEST,
    EAST,
    SOUTH_WEST,
    NORTH_WEST,
    EAST,
  ].map((direction) => ({ direction })),
};
