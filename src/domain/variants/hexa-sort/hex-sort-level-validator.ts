import { BoardShape } from '../../engine/board/board-shape';
import type { HexCoord } from '../../engine/hex/hex-coord';
import { HexGeometry } from '../../engine/hex/hex-geometry';
import { readHexCell } from '../../engine/hex/read-hex-cell';
import { SortLevelValidator } from './sort-level-validator';

/** Wires the Sort v1 format to hexagonal cells and boards. */
export function createHexSortLevelValidator(
  clearAt?: number,
): SortLevelValidator<HexCoord> {
  const geometry = new HexGeometry();
  return new SortLevelValidator(
    readHexCell,
    (radius) => BoardShape.ofRadius(geometry, radius),
    (cell) => geometry.neighbours(cell),
    clearAt,
  );
}
