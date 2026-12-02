import {
  type BoardExtent,
  type BoardFit,
  extentOf,
  fitBoard,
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
 * Height of the header and controls of the busiest game screen (Hexa Fit:
 * title, stats, five actions and a two-line status) on a small phone, the
 * worst case for the board. Only the tests use it: the screens measure.
 */
const BUSIEST_HEADER_AND_CONTROLS = 260;

/**
 * The space a game screen leaves for its board once its header and
 * controls took theirs, as `BoardArea` measures it.
 */
export function boardAreaOn(
  screen: ScreenBox,
  headerAndControlsHeight = BUSIEST_HEADER_AND_CONTROLS,
): ScreenBox {
  return {
    width: screen.width,
    height: screen.height - PORTRAIT_LAYOUT.topInset - headerAndControlsHeight,
  };
}

/** `fitBoard` with the app's rules, failing the test when nothing fits. */
export function aFittedBoard(area: ScreenBox, extent: BoardExtent): BoardFit {
  const fit = fitBoard(area, extent, PORTRAIT_LAYOUT);
  if (fit === null) throw new Error('The board does not fit the area');
  return fit;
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
