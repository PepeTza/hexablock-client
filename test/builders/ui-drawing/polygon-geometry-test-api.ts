import type { BoardPoint } from '@adapters/presentation/board/board-projection';
import {
  offsetPolygon,
  polygonCentroid,
  polygonRadius,
  scalePolygon,
} from '@frameworks/ui/components/SkiaPolygonCanvas';

import { PolygonMother, type PolygonShape, polygonOf } from './polygon-mother';

/**
 * Testing API: the plain geometry of a polygon the Skia canvas works with
 * (`polygonCentroid`, `polygonRadius`, `scalePolygon`, `offsetPolygon`).
 * `given` records the shape; `when` runs one operation on its corners;
 * `then` checks the result against the corners of the Mother.
 */
export class PolygonGeometryTestAPI {
  private shape: PolygonShape = 'square';
  private corners: readonly BoardPoint[] = [];
  private result: readonly BoardPoint[] | undefined;
  private point: BoardPoint | undefined;
  private radius: number | undefined;
  private moved: BoardPoint = { x: 0, y: 0 };
  private factor = 1;

  givenASquare(): this {
    this.shape = 'square';
    return this;
  }

  givenAHexagon(): this {
    this.shape = 'hexagon';
    return this;
  }

  givenNoCorners(): this {
    this.shape = 'none';
    return this;
  }

  whenTheCentroidIsFound(): this {
    this.corners = polygonOf(this.shape);
    this.point = polygonCentroid(this.corners);
    return this;
  }

  whenItIsScaledToHalf(): this {
    this.corners = polygonOf(this.shape);
    this.factor = 0.5;
    this.result = scalePolygon(this.corners, this.factor);
    return this;
  }

  whenItIsOffsetBy(dx: number, dy: number): this {
    this.corners = polygonOf(this.shape);
    this.moved = { x: dx, y: dy };
    this.result = offsetPolygon(this.corners, dx, dy);
    return this;
  }

  whenItsRadiusIsMeasured(): this {
    this.corners = polygonOf(this.shape);
    this.radius = polygonRadius(this.corners);
    return this;
  }

  whenTheCentroidAndRadiusAreFound(): this {
    this.whenTheCentroidIsFound();
    this.radius = polygonRadius(this.corners);
    return this;
  }

  /** The middle of the square Mother: its first column is centred there. */
  thenTheCentroidIsTheMiddleOfTheSquare(): this {
    const square = PolygonMother.aSquare();
    const [first, , third] = square;
    expect(this.point?.x).toBeCloseTo(((first?.x ?? 0) + (third?.x ?? 0)) / 2);
    expect(this.point?.y).toBeCloseTo(((first?.y ?? 0) + (third?.y ?? 0)) / 2);
    return this;
  }

  /** Each corner moves toward the centroid by the same fraction. */
  thenEveryCornerMovedTowardTheCentroid(): this {
    const center = polygonCentroid(this.corners);
    this.resulting().forEach(({ x, y }, index) => {
      const corner = this.corners[index];
      expect(x).toBeCloseTo(
        center.x + ((corner?.x ?? 0) - center.x) * this.factor,
      );
      expect(y).toBeCloseTo(
        center.y + ((corner?.y ?? 0) - center.y) * this.factor,
      );
    });
    return this;
  }

  thenEveryCornerMovedByTheSameAmount(): this {
    this.resulting().forEach(({ x, y }, index) => {
      expect(x).toBeCloseTo((this.corners[index]?.x ?? 0) + this.moved.x);
      expect(y).toBeCloseTo((this.corners[index]?.y ?? 0) + this.moved.y);
    });
    return this;
  }

  /** The radius of a regular polygon is the distance to any corner. */
  thenTheRadiusIsTheDistanceToTheCorners(): this {
    const center = polygonCentroid(this.corners);
    const [first] = this.corners;
    expect(this.radius).toBeCloseTo(
      Math.hypot((first?.x ?? 0) - center.x, (first?.y ?? 0) - center.y),
    );
    return this;
  }

  /** No corners: the centroid is the origin and there is no radius. */
  thenThereIsNoCentroidNorRadius(): this {
    expect(this.point).toEqual({ x: 0, y: 0 });
    expect(this.radius).toBe(0);
    return this;
  }

  private resulting(): readonly BoardPoint[] {
    if (this.result === undefined) {
      throw new Error('PolygonGeometryTestAPI: call a when first');
    }
    return this.result;
  }
}
