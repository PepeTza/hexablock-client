import type { HexCoord } from '../../engine/hex/hex-coord';
import { HexGeometry } from '../../engine/hex/hex-geometry';
import { loadHexPieceCatalog } from '../../engine/hex/hex-piece-catalog';
import { readHexCell } from '../../engine/hex/read-hex-cell';
import { FitLevelValidator } from './fit-level-validator';

/** Wires the Fit v1 format to the hex catalog and geometry. */
export function createHexFitLevelValidator(): FitLevelValidator<HexCoord> {
  const geometry = new HexGeometry();
  return new FitLevelValidator(
    geometry,
    loadHexPieceCatalog(geometry),
    readHexCell,
  );
}
