import {
  type BoardExtent,
  extentOf,
  type ScreenBox,
} from '@adapters/presentation/board/board-layout';
import { HexBoardProjection } from '@adapters/presentation/board/hex-board-projection';
import { BoardShape } from '@domain/engine/board/board-shape';
import type { HexCoord } from '@domain/engine/hex/hex-coord';
import { HexGeometry } from '@domain/engine/hex/hex-geometry';
import { PORTRAIT_LAYOUT } from '@frameworks/ui/layout/portrait-layout';

/**
 * Object Mother for the portrait layout (RNF-07): three screens, from a
 * small phone to a tablet, in density-independent pixels.
 */
export const SCREENS = {
  smallPhone: { width: 320, height: 568 },
  largePhone: { width: 412, height: 915 },
  tablet: { width: 800, height: 1280 },
} as const satisfies Record<string, ScreenBox>;

/**
 * The space a game screen leaves for its board once its header and
 * controls (`controlsHeight`) took theirs, as `useAvailableArea` measures it.
 */
export function boardAreaOn(
  screen: ScreenBox,
  controlsHeight = 260,
): ScreenBox {
  return {
    width: screen.width,
    height: screen.height - PORTRAIT_LAYOUT.topInset - controlsHeight,
  };
}

/** The cells of a hex board of `radius`, as a board screen draws them. */
export function aHexBoard(radius: number): readonly HexCoord[] {
  return BoardShape.ofRadius(new HexGeometry(), radius).coords;
}

/**
 * The extent of a hex board of `radius` measured as the screens measure it,
 * plus `extraHeight` cell units under it (a tray).
 */
export function aHexBoardExtent(radius: number, extraHeight = 0): BoardExtent {
  const unit = new HexBoardProjection({ x: 0, y: 0 }, 1);
  const extent = extentOf(
    aHexBoard(radius).map((coord) => unit.centerOf(coord)),
    PORTRAIT_LAYOUT.cellMargin,
  );
  return { ...extent, height: extent.height + extraHeight };
}
