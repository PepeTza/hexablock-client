import type { BoardPoint } from '@adapters/presentation/board/board-projection';

/** A rigid Fit tray piece: the cell centres and the vertices it is drawn with. */
export interface TrayPiece {
  readonly centers: readonly BoardPoint[];
  readonly vertices: readonly BoardPoint[];
}

/**
 * Object Mother (test data): the tray pieces whose footprint the Fit screen
 * measures. Every actor is static and goes through `build`, which refuses a
 * piece with a coordinate that is not a number.
 */
export class TrayPieceMother {
  /** Three cells whose centre is not the origin, off-centre vertices. */
  static anAsymmetricPiece(): TrayPiece {
    return TrayPieceMother.build({
      centers: [
        { x: -1, y: 0 },
        { x: 0, y: 0 },
        { x: 0.5, y: -1 },
      ],
      vertices: [
        { x: -1.8, y: 0.5 },
        { x: 1.2, y: -1.5 },
      ],
    });
  }

  static aPieceWithNoVertices(): TrayPiece {
    return TrayPieceMother.build({
      centers: [{ x: 0, y: 0 }],
      vertices: [],
    });
  }

  private static build(piece: TrayPiece): TrayPiece {
    const points = [...piece.centers, ...piece.vertices];
    if (points.some(({ x, y }) => !Number.isFinite(x) || !Number.isFinite(y))) {
      throw new Error('TrayPieceMother: refused a point that is not a number');
    }
    return piece;
  }
}
