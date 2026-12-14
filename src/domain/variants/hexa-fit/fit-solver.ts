import type { ICoord } from '../../engine/geometry/coord';
import type { Piece } from '../../engine/pieces/piece';

export interface FitSolutionPlacement<TCoord extends ICoord> {
  readonly pieceIndex: number;
  readonly anchor: TCoord;
  readonly rotation: number;
  readonly cells: readonly TCoord[];
}

interface IndexedPlacement<TCoord extends ICoord> {
  readonly placement: FitSolutionPlacement<TCoord>;
  readonly cellKeys: readonly string[];
}

/**
 * Exact-cover backtracking for a catalog-resolved Fit figure (RN-13).
 *
 * Adapts Donald E. Knuth, *Dancing Links* (2000), Algorithm X (`arXiv:cs/0011047`)
 * to coordinate sets with per-piece rotational footprint deduplication,
 * identical-piece symmetry breaking (`previousCopy`), and Minimum Remaining
 * Values (MRV) uncovered-cell selection with immediate zero-candidate pruning.
 */
export function solveFitFigure<TCoord extends ICoord>(
  figure: readonly TCoord[],
  pieces: readonly Piece<TCoord>[],
): readonly FitSolutionPlacement<TCoord>[] | null {
  const figureKeys = figure.map((cell) => cell.key());
  const keys = new Set(figureKeys);
  const area = pieces.reduce((sum, piece) => sum + piece.shape.size, 0);
  if (keys.size === 0 || keys.size !== figure.length || area !== keys.size) {
    return null;
  }

  const lastCopyByShape = new Map<string, number>();
  const previousCopy = pieces.map((piece, pieceIndex) => {
    const previous = lastCopyByShape.get(piece.shape.id);
    lastCopyByShape.set(piece.shape.id, pieceIndex);
    return previous;
  });

  const placementsByCell = new Map<string, IndexedPlacement<TCoord>[]>();
  pieces.forEach((piece, pieceIndex) => {
    const footprints = new Set<string>();
    for (let turn = 0; turn < piece.shape.geometry.rotationSteps; turn++) {
      const rotated = piece.rotate(turn);
      for (const anchor of figure) {
        const cells = rotated.cellsAt(anchor);
        const cellKeys = cells.map((cell) => cell.key());
        if (!cellKeys.every((key) => keys.has(key))) continue;
        const signature = JSON.stringify([...cellKeys].sort());
        if (footprints.has(signature)) continue;
        footprints.add(signature);

        const entry: IndexedPlacement<TCoord> = {
          placement: {
            pieceIndex,
            anchor,
            rotation: rotated.rotation,
            cells,
          },
          cellKeys,
        };
        for (const key of cellKeys) {
          const candidates = placementsByCell.get(key) ?? [];
          candidates.push(entry);
          placementsByCell.set(key, candidates);
        }
      }
    }
  });

  const chosen: FitSolutionPlacement<TCoord>[] = [];
  const usedPieces = new Set<number>();
  const covered = new Set<string>();

  function isLegal(item: IndexedPlacement<TCoord>): boolean {
    const pieceIndex = item.placement.pieceIndex;
    if (usedPieces.has(pieceIndex)) return false;
    const previous = previousCopy[pieceIndex];
    if (previous !== undefined && !usedPieces.has(previous)) return false;
    return !item.cellKeys.some((key) => covered.has(key));
  }

  function search(): boolean {
    let bestCandidates: IndexedPlacement<TCoord>[] | null = null;
    for (const key of figureKeys) {
      if (covered.has(key)) continue;
      const legal: IndexedPlacement<TCoord>[] = [];
      for (const item of placementsByCell.get(key) ?? []) {
        if (isLegal(item)) {
          legal.push(item);
        }
      }
      if (legal.length === 0) return false;
      if (bestCandidates === null || legal.length < bestCandidates.length) {
        bestCandidates = legal;
      }
    }

    if (bestCandidates === null) return true;

    for (const candidate of bestCandidates) {
      usedPieces.add(candidate.placement.pieceIndex);
      candidate.cellKeys.forEach((key) => covered.add(key));
      chosen.push(candidate.placement);
      if (search()) return true;
      chosen.pop();
      candidate.cellKeys.forEach((key) => covered.delete(key));
      usedPieces.delete(candidate.placement.pieceIndex);
    }

    return false;
  }

  return search() ? chosen : null;
}
