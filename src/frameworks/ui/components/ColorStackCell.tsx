import type { BoardPoint } from '@adapters/presentation/board/board-projection';
import { chipTowerLayers } from '@adapters/presentation/board/chip-tower';
import { StyleSheet, Text, View } from 'react-native';

import { SkiaPolygonCanvas, type SkiaPolygonCell } from './SkiaPolygonCanvas';
import { BOARD_COLORS } from '../theme/board-colors';

/** Scale 1 draws the visible base size; chip scales are relative to it. */
export type StackCornersAt = (
  center: BoardPoint,
  scale?: number,
) => readonly BoardPoint[];

export const STACK_CELL_COLOR = '#e8eef7';
/**
 * One display colour per chip colour index (the level spec allows 2 to 8
 * colours). A theme of the screen, not a rule: the domain only knows indexes.
 */
const CHIP_COLORS = [
  '#e11d48',
  '#2563eb',
  '#16a34a',
  '#f59e0b',
  '#7c3aed',
  '#0891b2',
  '#db2777',
  '#57534e',
];

/** The display colour of a chip colour index. */
export function chipColor(color: number): string {
  return CHIP_COLORS[color % CHIP_COLORS.length] ?? '#000000';
}

/** A chip tile is a little smaller than its cell, so the cell rim shows. */
const TILE_SCALE = 0.9;
/** How far a tile's darker edge shows below it, in cell sizes. */
const EDGE_DEPTH = 0.07;
/** Brightness of a tile's edge compared with its face. */
const EDGE_SHADE = 0.62;
/** Font size of the chip count on the top tile, in cell sizes. */
export const COUNT_SCALE = 0.36;

/** The same colour with each channel scaled down, for a tile's edge. */
function darker(hex: string): string {
  const value = parseInt(hex.slice(1), 16);
  const channel = (shift: number) =>
    Math.round(((value >> shift) & 0xff) * EDGE_SHADE)
      .toString(16)
      .padStart(2, '0');
  return `#${channel(16)}${channel(8)}${channel(0)}`;
}

/**
 * Computes the polygons for a stack of chips around `point` in
 * bottom-to-top painter's order (edge shadow then chip face per tile, `#249`).
 */
export function chipStackPolygons(
  point: BoardPoint,
  size: number,
  chips: readonly number[],
  cornersAt: StackCornersAt,
): readonly SkiaPolygonCell[] {
  const edge = Math.max(1, size * EDGE_DEPTH);
  const layers = chipTowerLayers(chips.length, size);
  const cells: SkiaPolygonCell[] = [];
  for (let index = 0; index < chips.length; index += 1) {
    const color = chips[index];
    if (color === undefined) continue;
    const y = point.y + (layers[index] ?? 0);
    const face = chipColor(color);
    cells.push(
      {
        corners: cornersAt({ x: point.x, y: y + edge }, TILE_SCALE),
        color: darker(face),
      },
      { corners: cornersAt({ x: point.x, y }, TILE_SCALE), color: face },
    );
  }
  return cells;
}

/** Vertical centre coordinate of the top tile in a stack (`#249`). */
export function chipTowerTopY(
  pointY: number,
  chipCount: number,
  size: number,
): number {
  const layers = chipTowerLayers(chipCount, size);
  return pointY + (layers[layers.length - 1] ?? 0);
}

/**
 * Computes the polygons for one board cell plus its chip stack
 * (`#229`, `#249`).
 */
export function colorStackPolygons(
  point: BoardPoint,
  size: number,
  chips: readonly number[] | null,
  cornersAt: StackCornersAt,
): readonly SkiaPolygonCell[] {
  const base: SkiaPolygonCell = {
    corners: cornersAt(point),
    color: chips === null ? BOARD_COLORS.emptyCell : STACK_CELL_COLOR,
  };
  return chips === null
    ? [base]
    : [base, ...chipStackPolygons(point, size, chips, cornersAt)];
}

export interface SortPlayAreaCell {
  readonly point: BoardPoint;
  readonly chips: readonly number[] | null;
}

export interface SortPlayAreaPolygons {
  readonly cells: readonly SkiaPolygonCell[];
  readonly floatingCells: readonly SkiaPolygonCell[];
}

/**
 * Composes every polygon for Hexa Sort's board and tray in painter's
 * order: all board cell bases first, then board stacks (in caller order),
 * then the tray base, then the tray stack either inline or in
 * `floatingCells` while dragging. Translating by `offset` lets the backing
 * Skia canvas include bleed around the play area without clipping dragged stacks.
 */
export function buildSortPlayAreaPolygons({
  boardCells,
  trayCenter,
  trayChips,
  cellSize,
  draggingTray,
  cornersAt,
  offset = { x: 0, y: 0 },
}: {
  readonly boardCells: readonly SortPlayAreaCell[];
  readonly trayCenter: BoardPoint;
  readonly trayChips: readonly number[];
  readonly cellSize: number;
  readonly draggingTray: boolean;
  readonly cornersAt: StackCornersAt;
  readonly offset?: BoardPoint;
}): SortPlayAreaPolygons {
  const shift = (point: BoardPoint): BoardPoint => ({
    x: point.x + offset.x,
    y: point.y + offset.y,
  });
  const cells: SkiaPolygonCell[] = [];
  for (const { chips, point } of boardCells) {
    cells.push({
      corners: cornersAt(shift(point)),
      color: chips === null ? BOARD_COLORS.emptyCell : STACK_CELL_COLOR,
    });
  }
  for (const { chips, point } of boardCells) {
    if (chips !== null) {
      cells.push(
        ...chipStackPolygons(shift(point), cellSize, chips, cornersAt),
      );
    }
  }
  const shiftedTrayCenter = shift(trayCenter);
  cells.push({
    corners: cornersAt(shiftedTrayCenter),
    color: STACK_CELL_COLOR,
  });
  const trayStackCells = chipStackPolygons(
    shiftedTrayCenter,
    cellSize,
    trayChips,
    cornersAt,
  );
  if (!draggingTray) {
    cells.push(...trayStackCells);
  }
  return {
    cells,
    floatingCells: draggingTray ? trayStackCells : [],
  };
}

/**
 * Standalone chip-count label centred on top of a tower's topmost tile.
 */
export function StackCountLabel({
  left,
  top,
  size,
  count,
}: {
  readonly left: number;
  readonly top: number;
  readonly size: number;
  readonly count: number;
}) {
  return (
    <View
      pointerEvents="none"
      style={[
        styles.count,
        {
          left,
          top,
          width: size * 2,
          height: size * 2,
        },
      ]}
    >
      <Text
        style={[
          styles.countText,
          { fontSize: Math.max(10, Math.round(size * COUNT_SCALE)) },
        ]}
      >
        {count}
      </Text>
    </View>
  );
}

/**
 * Chips drawn as a Skia tower of tiles around `point` (used when chips
 * fly between stacks during a cascade, `#229`, `#249`).
 */
export function ChipStack({
  point,
  size,
  chips,
  cornersAt,
  showCount = true,
  width = point.x * 2,
  height = point.y + size,
}: {
  readonly point: BoardPoint;
  readonly size: number;
  readonly chips: readonly number[];
  readonly cornersAt: StackCornersAt;
  readonly showCount?: boolean;
  readonly width?: number;
  readonly height?: number;
}) {
  const top = chipTowerTopY(point.y, chips.length, size);
  return (
    <View style={{ width, height }} pointerEvents="none">
      <SkiaPolygonCanvas
        width={width}
        height={height}
        cells={chipStackPolygons(point, size, chips, cornersAt)}
        preserveOrder
      />
      {showCount && chips.length > 0 && (
        <StackCountLabel
          left={point.x - size}
          top={top - size}
          size={size}
          count={chips.length}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  count: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: {
    fontWeight: '700',
    color: '#ffffff',
    textShadowColor: 'rgba(0, 0, 0, 0.45)',
    textShadowRadius: 2,
  },
});
