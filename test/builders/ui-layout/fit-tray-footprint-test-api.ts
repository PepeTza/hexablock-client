import type { BoardPoint } from '@adapters/presentation/board/board-projection';
import { fitTrayFootprint } from '@frameworks/ui/layout/fit-tray-footprint';
import { ARCILLA_GEOMETRY } from '@frameworks/ui/theme/arcilla-theme';

import { TrayPieceMother, type TrayPiece } from './tray-piece-mother';

/**
 * How many angles the sweep checks: a fine sweep (every 15 degrees) that
 * contains the 60 degree steps the screen rotates the piece by.
 */
const ANGLE_SAMPLES = 24;

/** The depth of the tile's bevel the footprint must also cover. */
const BEVEL_DEPTH = ARCILLA_GEOMETRY.tileSideDepth;

/**
 * Testing API: the centre and sweep radius of a tray piece
 * (`fitTrayFootprint`), which only the Fit screen calls. `given` records
 * which piece; `when` measures it; `then` checks the centre and that the
 * circle holds every vertex, and its bevel, at every rotation.
 */
export class FitTrayFootprintTestAPI {
  private kind: 'asymmetric' | 'no-vertices' = 'asymmetric';
  private piece: TrayPiece | undefined;
  private footprint: ReturnType<typeof fitTrayFootprint> | undefined;

  givenAnAsymmetricPiece(): this {
    this.kind = 'asymmetric';
    return this;
  }

  givenAPieceWithNoVertices(): this {
    this.kind = 'no-vertices';
    return this;
  }

  whenTheFootprintIsMeasured(): this {
    this.piece =
      this.kind === 'asymmetric'
        ? TrayPieceMother.anAsymmetricPiece()
        : TrayPieceMother.aPieceWithNoVertices();
    this.footprint = fitTrayFootprint(
      this.piece.centers,
      this.piece.vertices,
      BEVEL_DEPTH,
    );
    return this;
  }

  thenTheCenterIsTheAverageOfTheCells(): this {
    const { centers } = this.measured();
    const sum = centers.reduce(
      (total, { x, y }) => ({ x: total.x + x, y: total.y + y }),
      { x: 0, y: 0 },
    );
    const { center } = this.result();
    expect(center.x).toBeCloseTo(sum.x / centers.length);
    expect(center.y).toBeCloseTo(sum.y / centers.length);
    return this;
  }

  /** Whatever the rotation, each vertex and the bevel below it fit. */
  thenEveryVertexAndItsBevelFitAtEveryRotation(): this {
    const { center, radius } = this.result();
    for (const vertex of this.measured().vertices) {
      for (const bevel of [0, BEVEL_DEPTH]) {
        this.rotations().forEach((angle) => {
          const reach = this.rotated(vertex, bevel, center, angle);
          expect(Math.abs(reach.x)).toBeLessThanOrEqual(radius);
          expect(Math.abs(reach.y)).toBeLessThanOrEqual(radius);
        });
      }
    }
    return this;
  }

  thenTheRadiusIsZero(): this {
    expect(this.result().radius).toBe(0);
    return this;
  }

  private rotations(): readonly number[] {
    return Array.from(
      { length: ANGLE_SAMPLES },
      (_, step) => (step * 2 * Math.PI) / ANGLE_SAMPLES,
    );
  }

  private rotated(
    vertex: BoardPoint,
    bevel: number,
    center: BoardPoint,
    angle: number,
  ): BoardPoint {
    const x = vertex.x - center.x;
    const y = vertex.y + bevel - center.y;
    return {
      x: x * Math.cos(angle) - y * Math.sin(angle),
      y: x * Math.sin(angle) + y * Math.cos(angle),
    };
  }

  private measured(): TrayPiece {
    if (this.piece === undefined) {
      throw new Error(
        'FitTrayFootprintTestAPI: call whenTheFootprintIsMeasured()',
      );
    }
    return this.piece;
  }

  private result(): ReturnType<typeof fitTrayFootprint> {
    if (this.footprint === undefined) {
      throw new Error(
        'FitTrayFootprintTestAPI: call whenTheFootprintIsMeasured()',
      );
    }
    return this.footprint;
  }
}
