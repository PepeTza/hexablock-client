import type {
  BoardPoint,
  BoardProjectionFactory,
  IBoardProjection,
} from '@adapters/presentation/board/board-projection';
import type { ICoord } from '@domain/engine/geometry/coord';

function fixedGrid<T extends ICoord>(
  base: IBoardProjection<T>,
): IBoardProjection<T> {
  const centers = new Map<string, BoardPoint>();
  const corners = new Map<number, Map<string, readonly BoardPoint[]>>();
  return {
    centerOf(coord) {
      const key = coord.key();
      let point = centers.get(key);
      if (!point) {
        point = base.centerOf(coord);
        centers.set(key, point);
      }
      return point;
    },
    cornersOf(coord, scale = 1) {
      let layer = corners.get(scale);
      if (!layer) {
        layer = new Map();
        corners.set(scale, layer);
      }
      const key = coord.key();
      let points = layer.get(key);
      if (!points) {
        points = base.cornersOf(coord, scale);
        layer.set(key, points);
      }
      return points;
    },
    // Free points include moving pieces and must never accumulate in the cache.
    cornersAt: (point, scale) => base.cornersAt(point, scale),
    coordAt: (point) => base.coordAt(point),
  };
}

/** One unit grid and one fitted grid per mounted board. No game state or Skia resources. */
export function createBoardGeometry<T extends ICoord>(
  create: BoardProjectionFactory<T>,
) {
  const unit = fixedGrid(create({ x: 0, y: 0 }, 1));
  let last:
    | { x: number; y: number; size: number; projection: IBoardProjection<T> }
    | undefined;
  const project: BoardProjectionFactory<T> = (origin, size) => {
    if (
      !last ||
      last.x !== origin.x ||
      last.y !== origin.y ||
      last.size !== size
    ) {
      last = {
        x: origin.x,
        y: origin.y,
        size,
        projection: fixedGrid(create(origin, size)),
      };
    }
    return last.projection;
  };
  return { unit, project };
}
