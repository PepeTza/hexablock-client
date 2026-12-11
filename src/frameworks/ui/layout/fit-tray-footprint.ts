import type { BoardPoint } from '@adapters/presentation/board/board-projection';

/** The center and circular sweep of a rigid tray piece, including its bevel. */
export function fitTrayFootprint(
  centers: readonly BoardPoint[],
  vertices: readonly BoardPoint[],
  bevelDepth: number,
) {
  const center = centers.reduce(
    (sum, point) => ({
      x: sum.x + point.x / centers.length,
      y: sum.y + point.y / centers.length,
    }),
    { x: 0, y: 0 },
  );
  const radius = vertices.reduce(
    (max, point) =>
      Math.max(
        max,
        Math.hypot(point.x - center.x, point.y - center.y),
        Math.hypot(point.x - center.x, point.y - center.y + bevelDepth),
      ),
    0,
  );
  return { center, radius };
}
