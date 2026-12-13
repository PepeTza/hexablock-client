import type { BoardPoint } from '@adapters/presentation/board/board-projection';
import { chipTowerLayers } from '@adapters/presentation/board/chip-tower';

/** Normalized flight times, with enough separation to see each chip travel. */
export function sortChipFlightWindow(index: number, count: number) {
  if (count <= 1) return { start: 0, end: 1 };
  const spread = Math.min(0.72, (count - 1) * 0.38);
  const start = (index / (count - 1)) * spread;
  return { start, end: index === count - 1 ? 1 : 1 - spread + start };
}

/** Bound only the moving tiles. Each segment is linear between its three stops. */
export function sortFlightLayout(
  from: BoardPoint,
  to: BoardPoint,
  size: number,
  sourceCount: number,
  targetCount: number,
  count: number,
) {
  const source = chipTowerLayers(sourceCount, size);
  const target = chipTowerLayers(targetCount + count, size);
  let low = Infinity,
    high = -Infinity;
  const arcs = Array.from({ length: count }, (_, index) => {
    const fromY = from.y + (source[sourceCount - 1 - index] ?? 0);
    const toY = to.y + (target[targetCount + index] ?? 0);
    const midY = fromY + (toY - fromY) * 0.52 - size * 0.48;
    low = Math.min(low, fromY, midY, toY);
    high = Math.max(high, fromY, midY, toY);
    return { fromY, midY, toY, ...sortChipFlightWindow(index, count) };
  });
  const left = Math.floor(Math.min(from.x, to.x) - size);
  const top = count === 0 ? 0 : Math.floor(low - size);
  return {
    left,
    top,
    width: Math.ceil(Math.max(from.x, to.x) + size) - left,
    height: count === 0 ? 0 : Math.ceil(high + size) - top,
    arcs,
  };
}
