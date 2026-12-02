import type { BoardPoint } from './board-projection';

/** A box on screen, in density-independent pixels. */
export interface ScreenBox {
  readonly width: number;
  readonly height: number;
}

/**
 * How much room a game's drawing takes when one cell size is 1 (cell
 * units): its width, its height and where its centre is. A screen gives the
 * extent of what it draws (board, tray...), never pixels, so the same
 * drawing fits any screen (RNF-07).
 */
export interface BoardExtent {
  readonly width: number;
  readonly height: number;
  readonly center: BoardPoint;
}

/**
 * The layout rules of the portrait screens (RNF-07), as data so they change
 * in one place (CONTRIBUTING §4).
 */
export interface PortraitLayoutRules {
  /** Free space kept at each side of the drawing. */
  readonly gutter: number;
  /** Widest the drawing gets, so it stays readable on a tablet. */
  readonly maxContentWidth: number;
}

/** Where a drawing goes in the space a screen left for it. */
export interface BoardFit {
  /** The cell size that makes the whole drawing fit. */
  readonly cellSize: number;
  /** The drawing's size on screen at that cell size. */
  readonly width: number;
  readonly height: number;
  /** The room the drawing may use across, for what it lays out by width. */
  readonly contentWidth: number;
  /** The projection origin that centres the drawing in its box. */
  readonly origin: BoardPoint;
}

/**
 * The extent of a set of cell centres measured at cell size 1, with `margin`
 * cell units around them (a hex cell reaches one size past its centre).
 */
export function extentOf(
  points: readonly BoardPoint[],
  margin: number,
): BoardExtent {
  if (points.length === 0) {
    return { width: margin, height: margin, center: { x: 0, y: 0 } };
  }
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  return {
    width: maxX - minX + margin,
    height: maxY - minY + margin,
    center: { x: (minX + maxX) / 2, y: (minY + maxY) / 2 },
  };
}

/**
 * Presentation policy (RNF-07): the largest cell size at which `extent`
 * fits inside `area` without clipping, keeping the gutters and the widest
 * content width. `null` when nothing fits: before the area is measured
 * (zero size) or when it is narrower than the gutters, so a screen never
 * builds a projection with no cell size.
 */
export function fitBoard(
  area: ScreenBox,
  extent: BoardExtent,
  rules: PortraitLayoutRules,
): BoardFit | null {
  const contentWidth = Math.max(
    0,
    Math.min(area.width - 2 * rules.gutter, rules.maxContentWidth),
  );
  const height = Math.max(0, area.height);
  const cellSize = Math.min(
    contentWidth / extent.width,
    height / extent.height,
  );
  if (!(cellSize > 0)) return null;
  return {
    cellSize,
    width: extent.width * cellSize,
    height: extent.height * cellSize,
    contentWidth,
    origin: originFor(extent, cellSize),
  };
}

/**
 * The projection origin that centres `extent`, drawn at `cellSize`, in a
 * box of its own size: for a screen that draws more than one part (a board
 * and a tray) and places each one itself.
 */
export function originFor(extent: BoardExtent, cellSize: number): BoardPoint {
  return {
    x: (extent.width / 2 - extent.center.x) * cellSize,
    y: (extent.height / 2 - extent.center.y) * cellSize,
  };
}
