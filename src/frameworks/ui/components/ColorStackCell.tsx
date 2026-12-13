import type { BoardPoint } from '@adapters/presentation/board/board-projection';
import { chipTowerLayers } from '@adapters/presentation/board/chip-tower';
import { StyleSheet, Text, View } from 'react-native';

import {
  ARCILLA_COLORS,
  ARCILLA_GEOMETRY,
  arcillaTileAt,
} from '../theme/arcilla-theme';
import { BOARD_COLORS } from '../theme/board-colors';
import {
  SkiaPolygonCanvas,
  type SkiaPolygonCell,
  scalePolygon,
} from './SkiaPolygonCanvas';

/** Scale 1 draws the visible base size; chip scales are relative to it. */
export type StackCornersAt = (
  center: BoardPoint,
  scale?: number,
) => readonly BoardPoint[];

export const STACK_CELL_COLOR = ARCILLA_COLORS.cellInsetLower;

/** The display colour of a chip colour index. */
export function chipColor(color: number): string {
  return arcillaTileAt(color).face;
}

/** Font size of the chip count on the top tile, in cell sizes. */
export const COUNT_SCALE = 0.28;

function recessBaseCell(
  corners: readonly BoardPoint[],
  occupied: boolean,
): SkiaPolygonCell {
  return {
    corners,
    color: occupied ? STACK_CELL_COLOR : BOARD_COLORS.emptyCell,
    kind: 'recess',
    cutback: ARCILLA_GEOMETRY.cornerCutback,
    rimColor: ARCILLA_COLORS.cellRim,
    edgeColor: ARCILLA_COLORS.cellEdge,
  };
}

/**
 * Computes the beveled Arcilla tile polygons for a stack of chips around
 * `point` in bottom-to-top painter's order (`#249`), drawing a crisp symbol
 * only on the topmost chip so stacked rims stay legible.
 */
export function chipStackPolygons(
  point: BoardPoint,
  size: number,
  chips: readonly number[],
  cornersAt: StackCornersAt,
): readonly SkiaPolygonCell[] {
  const layers = chipTowerLayers(chips.length, size);
  const sideDepth = Math.max(1.5, size * 0.12);
  const cells: SkiaPolygonCell[] = [];
  for (let index = 0; index < chips.length; index += 1) {
    const color = chips[index];
    if (color === undefined) continue;
    const y = point.y + (layers[index] ?? 0);
    const swatch = arcillaTileAt(color);
    const isTop = index === chips.length - 1;
    cells.push({
      corners: cornersAt({ x: point.x, y }, ARCILLA_GEOMETRY.tileScale),
      color: swatch.face,
      kind: 'tile',
      cutback: ARCILLA_GEOMETRY.cornerCutback,
      highlightColor: swatch.highlight,
      sideColor: swatch.side,
      sideDepth,
      edgeColor: swatch.highlight,
      ...(isTop ? { markColor: swatch.mark, symbol: swatch.symbol } : {}),
    });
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
  const base = recessBaseCell(cornersAt(point), chips !== null);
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

/** The centred board only needs the visible side margins plus room for feedback motion. */
export function sortCanvasOffset(
  windowWidth: number,
  playWidth: number,
  bleed: number,
): BoardPoint {
  const visibleMargin = Math.max(0, (windowWidth - playWidth) / 2);
  return { x: Math.min(bleed, Math.ceil(visibleMargin) + 12), y: bleed };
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
  trayScale = 1,
}: {
  readonly boardCells: readonly SortPlayAreaCell[];
  readonly trayCenter: BoardPoint;
  readonly trayChips: readonly number[];
  readonly cellSize: number;
  readonly draggingTray: boolean;
  readonly cornersAt: StackCornersAt;
  readonly offset?: BoardPoint;
  readonly trayScale?: number;
}): SortPlayAreaPolygons {
  const shift = (point: BoardPoint): BoardPoint => ({
    x: point.x + offset.x,
    y: point.y + offset.y,
  });
  const cells: SkiaPolygonCell[] = [];
  for (const { chips, point } of boardCells) {
    cells.push(recessBaseCell(cornersAt(shift(point)), chips !== null));
  }
  for (const { chips, point } of boardCells) {
    if (chips !== null) {
      cells.push(
        ...chipStackPolygons(shift(point), cellSize, chips, cornersAt),
      );
    }
  }
  const shiftedTrayCenter = shift(trayCenter);
  cells.push(recessBaseCell(cornersAt(shiftedTrayCenter), true));
  const trayStackCells = chipStackPolygons(
    shiftedTrayCenter,
    cellSize,
    trayChips,
    cornersAt,
  );
  if (!draggingTray && trayScale === 1) {
    cells.push(...trayStackCells);
  } else if (!draggingTray) {
    cells.push(
      ...trayStackCells.map((cell) => ({
        ...cell,
        corners: scalePolygon(cell.corners, trayScale, shiftedTrayCenter),
        sideDepth:
          cell.sideDepth === undefined ? undefined : cell.sideDepth * trayScale,
      })),
    );
  }
  return {
    cells,
    floatingCells: draggingTray ? trayStackCells : [],
  };
}

/**
 * Dark-clay circular count badge anchored on the upper edge of a tower's top
 * tile so centered symbols remain readable.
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
  const badgeSize = Math.max(21, Math.round(size * 0.62));
  return (
    <View
      pointerEvents="none"
      style={[
        styles.countContainer,
        {
          left,
          top,
          width: size * 2,
          height: size * 2,
        },
      ]}
    >
      <View
        style={[
          styles.badge,
          {
            right: size * 0.09,
            top: size * 0.06,
            minWidth: badgeSize,
            height: badgeSize,
            borderRadius: badgeSize / 2,
          },
        ]}
      >
        <Text
          style={[
            styles.countText,
            { fontSize: Math.max(12, Math.round(size * COUNT_SCALE)) },
          ]}
        >
          {count}
        </Text>
      </View>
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
  countContainer: {
    position: 'absolute',
  },
  badge: {
    position: 'absolute',
    backgroundColor: ARCILLA_COLORS.badgeDark,
    borderWidth: 1.5,
    borderColor: ARCILLA_COLORS.badgeBorder,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: {
    fontWeight: '800',
    color: ARCILLA_COLORS.contentInverse,
    fontVariant: ['tabular-nums'],
  },
});
