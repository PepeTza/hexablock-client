import type { ICoord } from '@domain/engine/geometry/coord';

export interface BoardPoint {
  readonly x: number;
  readonly y: number;
}

/** Presentation adapter boundary for mapping between board and screen. */
export interface IBoardProjection<TCoord extends ICoord> {
  centerOf(coord: TCoord): BoardPoint;
  /** Cell vertices in viewport coordinates, at full size by default. */
  cornersOf(coord: TCoord, scale?: number): readonly BoardPoint[];
  /** Vertices around a viewport point, at full size by default. */
  cornersAt(center: BoardPoint, scale?: number): readonly BoardPoint[];
  coordAt(point: BoardPoint): TCoord;
}

/** Factory creating a geometry-specific board projection for a viewport origin and cell size. */
export type BoardProjectionFactory<TCoord extends ICoord> = (
  origin: BoardPoint,
  size: number,
) => IBoardProjection<TCoord>;
