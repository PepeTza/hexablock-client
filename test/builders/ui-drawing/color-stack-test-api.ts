import type { BoardPoint } from '@adapters/presentation/board/board-projection';
import {
  buildSortPlayAreaPolygons,
  chipColor,
  chipStackPolygons,
  chipTowerTopY,
  STACK_CELL_COLOR,
  type SortPlayAreaPolygons,
} from '@frameworks/ui/components/ColorStackCell';
import type { SkiaPolygonCell } from '@frameworks/ui/components/SkiaPolygonCanvas';
import {
  ARCILLA_GEOMETRY,
  arcillaTileAt,
} from '@frameworks/ui/theme/arcilla-theme';
import { BOARD_COLORS } from '@frameworks/ui/theme/board-colors';

import { SquareCorners } from './square-corners';

const CELL_SIZE = 20;
const TRAY_CENTER: BoardPoint = { x: 20, y: 80 };
const STACK_POINT: BoardPoint = { x: 30, y: 100 };
/** Smaller than the minimum side, so both cells get the same one. */
const TINY_CELLS = [1, 2];
const BIG_CELL = 100;

/**
 * Testing API: the polygons of Hexa Sort's board, tray and chip stacks
 * (`buildSortPlayAreaPolygons`, `chipStackPolygons`, `chipTowerTopY`),
 * which only the Sort screen calls. Every cell is a square (`SquareCorners`).
 * `given` records the board cells, tray, drag and bleed as plain data;
 * `when` builds the polygons; `then` checks their order, colours and place.
 */
export class ColorStackTestAPI {
  /** Each board cell holds its chips (colour indexes), or none when empty. */
  private boardChips: Array<readonly number[] | null> = [];
  private trayChips: readonly number[] = [];
  private dragging = false;
  private bleed: BoardPoint = { x: 0, y: 0 };
  private stackChips: readonly number[] = [];
  private cellSizes: readonly number[] = [CELL_SIZE];
  private squares = new SquareCorners(CELL_SIZE);
  private playArea: SortPlayAreaPolygons | undefined;
  private stacks: ReadonlyArray<readonly SkiaPolygonCell[]> | undefined;

  givenAnEmptyBoardCell(): this {
    this.boardChips.push(null);
    return this;
  }

  givenABoardCellWithChips(...chips: number[]): this {
    this.boardChips.push(chips);
    return this;
  }

  givenATrayWithChips(...chips: number[]): this {
    this.trayChips = chips;
    return this;
  }

  givenTheTrayIsDragged(): this {
    this.dragging = true;
    return this;
  }

  givenABleedOf(x: number, y: number): this {
    this.bleed = { x, y };
    return this;
  }

  /** A stack whose chips take the colour indexes 0, 1, 2... bottom first. */
  givenAStackOf(chipCount: number): this {
    this.stackChips = Array.from({ length: chipCount }, (_, index) => index);
    return this;
  }

  givenATinyAndABigCell(): this {
    this.stackChips = [0];
    this.cellSizes = [...TINY_CELLS, BIG_CELL];
    return this;
  }

  whenThePlayAreaIsBuilt(): this {
    this.playArea = buildSortPlayAreaPolygons({
      boardCells: this.boardChips.map((chips, index) => ({
        point: this.boardPoint(index),
        chips,
      })),
      trayCenter: TRAY_CENTER,
      trayChips: this.trayChips,
      cellSize: CELL_SIZE,
      cornersAt: this.squares.cornersAt,
      draggingTray: this.dragging,
      offset: this.bleed,
    });
    return this;
  }

  whenTheStackIsDrawn(): this {
    this.stacks = this.cellSizes.map((size) =>
      chipStackPolygons(
        STACK_POINT,
        size,
        this.stackChips,
        new SquareCorners(size).cornersAt,
      ),
    );
    return this;
  }

  /** Board bases, then the board stacks, then the tray base and its stack. */
  thenBasesComeBeforeStacksAndTheTrayComesLast(): this {
    const boardStacks = this.boardChips.flatMap((chips) =>
      (chips ?? []).map(() => 'tile'),
    );
    const expected = [
      ...this.boardChips.map(() => 'recess'),
      ...boardStacks,
      'recess',
      ...this.trayChips.map(() => 'tile'),
    ];
    expect(this.built().cells.map(({ kind }) => kind)).toEqual(expected);
    return this;
  }

  /** Empty cells keep the empty colour; occupied cells and the tray do not. */
  thenOnlyEmptyBasesKeepTheEmptyColor(): this {
    const bases = this.built().cells.filter(({ kind }) => kind === 'recess');
    expect(bases.map(({ color }) => color)).toEqual([
      ...this.boardChips.map((chips) =>
        chips === null ? BOARD_COLORS.emptyCell : STACK_CELL_COLOR,
      ),
      STACK_CELL_COLOR,
    ]);
    return this;
  }

  thenEveryBaseIsShiftedByTheBleed(): this {
    const bases = this.built().cells.filter(({ kind }) => kind === 'recess');
    const points = [
      ...this.boardChips.map((_, index) => this.boardPoint(index)),
      TRAY_CENTER,
    ];
    expect(bases.map(({ corners }) => corners)).toEqual(
      points.map((point) =>
        this.squares.cornersAt({
          x: point.x + this.bleed.x,
          y: point.y + this.bleed.y,
        }),
      ),
    );
    return this;
  }

  /** Nothing floats: the tray chips are drawn in the play area itself. */
  thenTheTrayStackStaysInline(): this {
    const { cells, floatingCells } = this.built();
    expect(floatingCells).toEqual([]);
    expect(
      cells.map(({ color }) => color).slice(-this.trayChips.length),
    ).toEqual(this.trayChips.map(chipColor));
    return this;
  }

  /** Only the tray base stays on the board; its chips float. */
  thenTheTrayStackFloats(): this {
    const { cells, floatingCells } = this.built();
    expect(cells).toHaveLength(this.boardChips.length + 1);
    expect(floatingCells.map(({ color }) => color)).toEqual(
      this.trayChips.map(chipColor),
    );
    // Pins consistency with chipTowerTopY; the rising order test pins the tower itself.
    const lastChip = floatingCells[floatingCells.length - 1];
    expect(lastChip?.corners).toEqual(
      this.squares.cornersAt(
        {
          x: TRAY_CENTER.x + this.bleed.x,
          y: chipTowerTopY(
            TRAY_CENTER.y + this.bleed.y,
            this.trayChips.length,
            CELL_SIZE,
          ),
        },
        ARCILLA_GEOMETRY.tileScale,
      ),
    );
    return this;
  }

  /** The count label sits where the top chip is drawn. */
  thenTheTopChipSitsAtTheTopOfTheTower(): this {
    const cells = this.drawn();
    // Pins consistency between label and chip; the rising order test pins the tower itself.
    const topY = chipTowerTopY(
      STACK_POINT.y,
      this.stackChips.length,
      CELL_SIZE,
    );
    expect(cells[cells.length - 1]?.corners).toEqual(
      this.squares.cornersAt(
        { x: STACK_POINT.x, y: topY },
        ARCILLA_GEOMETRY.tileScale,
      ),
    );
    return this;
  }

  /** Chips keep their own colours, bottom first, each one higher up. */
  thenChipsRiseInOrderInTheirOwnColors(): this {
    const cells = this.drawn();
    expect(cells.map(({ color }) => color)).toEqual(
      this.stackChips.map(chipColor),
    );
    const tops = cells.map(({ corners }) => corners[0]?.y ?? 0);
    tops.slice(1).forEach((top, index) => {
      expect(top).toBeLessThan(tops[index] ?? 0);
    });
    return this;
  }

  thenOnlyTheTopChipHasASymbol(): this {
    const cells = this.drawn();
    const top = cells[cells.length - 1];
    const topSwatch = arcillaTileAt(
      this.stackChips[this.stackChips.length - 1] ?? 0,
    );
    expect(top?.symbol).toBe(topSwatch.symbol);
    expect(top?.markColor).toBe(topSwatch.mark);
    cells.slice(0, -1).forEach((cell) => {
      expect(cell.symbol).toBeUndefined();
    });
    return this;
  }

  /** Tiny cells share the minimum side; a big cell has a deeper one. */
  thenTheSideStaysVisibleOnTinyCells(): this {
    const [tinyA, tinyB, big] = this.sideDepths();
    expect(tinyA).toBeGreaterThan(0);
    expect(tinyB).toBe(tinyA);
    expect(big).toBeGreaterThan(tinyA ?? 0);
    return this;
  }

  private sideDepths(): ReadonlyArray<number | undefined> {
    if (this.stacks === undefined) {
      throw new Error('ColorStackTestAPI: call whenTheStackIsDrawn()');
    }
    return this.stacks.map((cells) => cells[0]?.sideDepth);
  }

  private boardPoint(index: number): BoardPoint {
    return { x: 10 + index * CELL_SIZE, y: 20 };
  }

  private built(): SortPlayAreaPolygons {
    if (this.playArea === undefined) {
      throw new Error('ColorStackTestAPI: call whenThePlayAreaIsBuilt()');
    }
    return this.playArea;
  }

  private drawn(): readonly SkiaPolygonCell[] {
    const cells = this.stacks?.[0];
    if (cells === undefined) {
      throw new Error('ColorStackTestAPI: call whenTheStackIsDrawn()');
    }
    return cells;
  }
}
