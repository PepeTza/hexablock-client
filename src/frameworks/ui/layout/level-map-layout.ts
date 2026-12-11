import type { BoardPoint } from '@adapters/presentation/board/board-projection';

export interface LevelMapNode extends BoardPoint {
  readonly index: number;
}

export interface LevelMapSegment {
  readonly from: BoardPoint;
  readonly to: BoardPoint;
}

export interface LevelMapLayout {
  readonly width: number;
  readonly height: number;
  readonly nodeRadius: number;
  readonly nodes: readonly LevelMapNode[];
  readonly segments: readonly LevelMapSegment[];
}

const ZIGZAG_CYCLE: readonly number[] = [0.5, 0.76, 0.5, 0.24];
const NODE_RADIUS = 25;
const ROW_STEP = 60;
const TOP_PADDING = 52;
const BOTTOM_PADDING = 48;

/**
 * Computes deterministic S-curve zigzag node coordinates and path segments
 * for `count` ordered levels inside a map viewport of width `viewportWidth`.
 */
export function buildZigzagLevelMap(
  count: number,
  viewportWidth: number,
): LevelMapLayout {
  const safeCount = Math.max(0, Math.floor(count));
  const width = Math.max(240, viewportWidth);
  const margin = Math.max(54, NODE_RADIUS + 22);
  const usableWidth = Math.max(0, width - margin * 2);

  if (safeCount === 0) {
    return {
      width,
      height: 180,
      nodeRadius: NODE_RADIUS,
      nodes: [],
      segments: [],
    };
  }

  const nodes: LevelMapNode[] = [];
  for (let index = 0; index < safeCount; index += 1) {
    const ratio = ZIGZAG_CYCLE[index % ZIGZAG_CYCLE.length] ?? 0.5;
    const x = Math.round(margin + usableWidth * ratio);
    const y = TOP_PADDING + (safeCount - 1 - index) * ROW_STEP;
    nodes.push({ index, x, y });
  }

  const segments: LevelMapSegment[] = [];
  for (let index = 0; index < nodes.length - 1; index += 1) {
    const from = nodes[index];
    const to = nodes[index + 1];
    if (from !== undefined && to !== undefined) {
      segments.push({ from, to });
    }
  }

  return {
    width,
    height: TOP_PADDING + (safeCount - 1) * ROW_STEP + BOTTOM_PADDING,
    nodeRadius: NODE_RADIUS,
    nodes,
    segments,
  };
}
