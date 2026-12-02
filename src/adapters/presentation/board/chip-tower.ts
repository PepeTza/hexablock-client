/** Rise of one chip over the one below it, as a fraction of the cell size. */
const LAYER_STEP = 0.13;

/** Highest a tower may rise, bottom tile to top tile, in cell sizes. */
const MAX_TOWER_RISE = 0.9;

/**
 * Lays out a stack of `chipCount` chips as a tower of hex tiles on a cell of
 * `size` (centre to corner), as hex sort games draw it. Returns, bottom chip
 * first, the vertical offset of each tile from the cell centre in screen
 * pixels (down is positive): the bottom chip sits on the cell and each chip
 * rises one step over the one below, so a tall tower covers part of the cell
 * above it. Tall stacks shrink the step so the tower never rises more than
 * `MAX_TOWER_RISE` cell sizes. An empty stack has no tiles. Pure, so a Skia
 * board (#229) can reuse it.
 */
export function chipTowerLayers(
  chipCount: number,
  size: number,
): readonly number[] {
  const steps = chipCount - 1;
  // With one chip there is no step: dividing by zero steps would give NaN
  // for a cell not measured yet (size 0).
  const step =
    steps <= 0
      ? 0
      : Math.min(LAYER_STEP * size, (MAX_TOWER_RISE * size) / steps);
  return Array.from({ length: chipCount }, (_, layer) => -layer * step);
}

/**
 * Room to leave above a cell of `size` so the tallest tower fits: a screen
 * adds it above its top row and its tray, so no tower paints over the text
 * above them (#249).
 */
export function chipTowerHeadroom(size: number): number {
  return MAX_TOWER_RISE * size;
}
