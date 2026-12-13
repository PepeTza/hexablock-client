import {
  type BoardExtent,
  type BoardFit,
  extentOf,
  fitBoard,
  type ScreenBox,
} from '@adapters/presentation/board/board-layout';
import { HexBoardProjection } from '@adapters/presentation/board/hex-board-projection';
import { BoardShape } from '@domain/engine/board/board-shape';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import { HexGeometry } from '@domain/engine/hex/hex-geometry';
import { PORTRAIT_LAYOUT } from '@frameworks/ui/layout/portrait-layout';

import { type ScreenKind, ScreenMother } from './screen-mother';

/**
 * Height of the header and controls of the busiest game screen (Hexa Fit:
 * title, stats, five actions and a two-line status) on a small phone, the
 * worst case for the board. Only the tests use it: the screens measure.
 */
const BUSIEST_HEADER_AND_CONTROLS = 260;

/** Distance a cell may pass the box by because of rounding. */
const TOLERANCE = 1e-9;

/** The space the board is fitted in, as `given` records it. */
type AreaKind = 'board-area' | 'not-measured' | 'narrower-than-the-gutters';

/**
 * Testing API: fitting a game's drawing into the space its screen leaves
 * (`fitBoard`, RNF-07, D-30). `given` records the screen, the room the
 * header and controls take and what is drawn (a hex board, a tray under it,
 * or nothing); `when` measures that drawing as the screens do and fits it
 * with the app's portrait layout; `then` checks the fit.
 */
export class BoardLayoutTestAPI {
  private screen: ScreenKind = 'small-phone';
  private headerAndControls = BUSIEST_HEADER_AND_CONTROLS;
  private areaKind: AreaKind = 'board-area';
  private radius = 2;
  private trayHeight = 0;
  private drawsNothing = false;
  private offCentre = false;
  private area: ScreenBox | undefined;
  private fit: BoardFit | null | undefined;

  givenTheScreenOf(kind: ScreenKind): this {
    this.screen = kind;
    return this;
  }

  /** A short board area, as on a small phone with a tall header. */
  givenTheHeaderAndControlsTake(height: number): this {
    this.headerAndControls = height;
    return this;
  }

  givenAHexBoardOfRadius(radius: number): this {
    this.radius = radius;
    return this;
  }

  /** `cellUnits` cell sizes of tray drawn under the board. */
  givenATrayUnderTheBoard(cellUnits: number): this {
    this.trayHeight = cellUnits;
    return this;
  }

  /**
   * The board drawn away from the origin, three columns east and two rows
   * south, as a tray's pieces are: its centre is not (0, 0) in either axis.
   */
  givenTheDrawingIsOffCentre(): this {
    this.offCentre = true;
    return this;
  }

  /** No cell to draw, such as an empty tray. */
  givenNothingToDraw(): this {
    this.drawsNothing = true;
    return this;
  }

  /** The area reports size 0, as before its first layout. */
  givenTheAreaIsNotMeasuredYet(): this {
    this.areaKind = 'not-measured';
    return this;
  }

  givenAnAreaNarrowerThanTheGutters(): this {
    this.areaKind = 'narrower-than-the-gutters';
    return this;
  }

  whenTheDrawingIsFitted(): this {
    this.area = this.areaToFit();
    this.fit = fitBoard(this.area, this.extent(), PORTRAIT_LAYOUT);
    return this;
  }

  /** The drawing has a cell size and fits inside the gutters (nothing clipped). */
  thenNothingIsClipped(): this {
    const { fit, area } = this.fitted();
    expect(fit.cellSize).toBeGreaterThan(0);
    expect(fit.width).toBeLessThanOrEqual(
      area.width - 2 * PORTRAIT_LAYOUT.gutter,
    );
    expect(fit.height).toBeLessThanOrEqual(area.height);
    return this;
  }

  /** Each hex cell, one cell size around its centre, is inside the drawing. */
  thenEveryCellIsInside(): this {
    const { fit } = this.fitted();
    const projection = new HexBoardProjection(fit.origin, fit.cellSize);
    expect(this.cells().length).toBeGreaterThan(0);
    for (const coord of this.cells()) {
      const { x, y } = projection.centerOf(coord);
      expect(x - fit.cellSize).toBeGreaterThanOrEqual(-TOLERANCE);
      expect(x + fit.cellSize).toBeLessThanOrEqual(fit.width + TOLERANCE);
      expect(y - fit.cellSize).toBeGreaterThanOrEqual(-TOLERANCE);
      expect(y + fit.cellSize).toBeLessThanOrEqual(fit.height + TOLERANCE);
    }
    return this;
  }

  /** Readable, not stretched across a wide screen. */
  thenItStaysWithinTheContentWidth(): this {
    const { fit } = this.fitted();
    expect(fit.width).toBeLessThanOrEqual(PORTRAIT_LAYOUT.maxContentWidth);
    expect(fit.contentWidth).toBe(PORTRAIT_LAYOUT.maxContentWidth);
    return this;
  }

  /** The height decides the cell size, and the width still has room. */
  thenTheHeightDecides(): this {
    const { fit, area } = this.fitted();
    expect(fit.height).toBeCloseTo(area.height);
    expect(fit.width).toBeLessThan(area.width - 2 * PORTRAIT_LAYOUT.gutter);
    return this;
  }

  /** Only the margin around a cell is kept: a square, centred in its box. */
  thenOnlyTheMarginIsKept(): this {
    const { fit } = this.fitted();
    const side = PORTRAIT_LAYOUT.cellMargin * fit.cellSize;
    expect(fit.width).toBeCloseTo(side);
    expect(fit.height).toBeCloseTo(side);
    expect(fit.origin.x).toBeCloseTo(side / 2);
    expect(fit.origin.y).toBeCloseTo(side / 2);
    return this;
  }

  /** No cell size, so the screen builds no projection (D-30). */
  thenNothingIsDrawn(): this {
    this.ensureFitted();
    expect(this.fit).toBeNull();
    return this;
  }

  private areaToFit(): ScreenBox {
    if (this.areaKind === 'not-measured') return { width: 0, height: 0 };
    if (this.areaKind === 'narrower-than-the-gutters') {
      return { width: 2 * PORTRAIT_LAYOUT.gutter, height: 400 };
    }
    const screen = ScreenMother.of(this.screen);
    return {
      width: screen.width,
      height: screen.height - PORTRAIT_LAYOUT.topInset - this.headerAndControls,
    };
  }

  /** The drawing measured as the screens measure it, at cell size 1. */
  private extent(): BoardExtent {
    const unit = new HexBoardProjection({ x: 0, y: 0 }, 1);
    const extent = extentOf(
      this.cells().map((coord) => unit.centerOf(coord)),
      PORTRAIT_LAYOUT.cellMargin,
    );
    return { ...extent, height: extent.height + this.trayHeight };
  }

  private cells(): readonly HexCoord[] {
    if (this.drawsNothing) return [];
    return BoardShape.ofRadius(new HexGeometry(), this.radius).coords.map(
      ({ q, r }) =>
        this.offCentre ? new HexCoord(q + 3, r + 2) : new HexCoord(q, r),
    );
  }

  private fitted(): { readonly fit: BoardFit; readonly area: ScreenBox } {
    this.ensureFitted();
    expect(this.fit).not.toBeNull();
    if (this.fit == null || this.area === undefined) {
      throw new Error('BoardLayoutTestAPI: the drawing did not fit');
    }
    return { fit: this.fit, area: this.area };
  }

  private ensureFitted(): void {
    if (this.fit === undefined) {
      throw new Error('BoardLayoutTestAPI: call whenTheDrawingIsFitted()');
    }
  }
}
