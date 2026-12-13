import { isIntIn } from '../engine/guards/type-guards';
import type { GameId } from '../progress/player-progress';

/**
 * The board radii an admin may set for Hexa Merge (api-contracts §8): the
 * hexagon of that radius has `3·r·(r + 1) + 1` cells, 19 for radius 2 and
 * 127 for radius 6. Data, not scattered constants (`CONTRIBUTING.md` §4).
 */
export const MERGE_BOARD_RADIUS_RANGE = { min: 2, max: 6 } as const;

/** The games whose board size is server config (backend #47). */
export const BOARD_CONFIG_GAMES: readonly GameId[] = ['hexa-merge'];

/** Whether `value` is a board radius the server and the app accept. */
export function isBoardRadius(value: unknown): value is number {
  return isIntIn(
    value,
    MERGE_BOARD_RADIUS_RANGE.min,
    MERGE_BOARD_RADIUS_RANGE.max,
  );
}
