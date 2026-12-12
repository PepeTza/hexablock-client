import { Board } from '@domain/engine/board/board';
import { BoardShape } from '@domain/engine/board/board-shape';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import { HexGeometry } from '@domain/engine/hex/hex-geometry';
import { ColorStack } from '@domain/variants/hexa-sort/color-stack';

/** The centre and the cells around it a cascade test names. */
export type CascadeCell =
  'centre' | 'east' | 'south-east' | 'west' | 'far east';

export type Colour = 'red' | 'blue' | 'green';

/** `count` chips of one colour lying together, part of a stack. */
export type Run = readonly [Colour, number];

/** The colour indexes of the level spec. */
export const COLOUR_INDEX: Readonly<Record<Colour, number>> = {
  red: 0,
  blue: 1,
  green: 2,
};

/**
 * The hexagonal cells, in the geometry's neighbour order around the centre
 * (E, SE, SW, W, NW, NE), then far east.
 */
export const CASCADE_CELLS: Readonly<Record<CascadeCell, HexCoord>> = {
  centre: new HexCoord(0, 0),
  east: new HexCoord(1, 0),
  'south-east': new HexCoord(0, 1),
  west: new HexCoord(-1, 0),
  'far east': new HexCoord(2, 0),
};

export interface StackOn {
  readonly cell: CascadeCell;
  /** The stack's runs, bottom to top. */
  readonly runs: readonly Run[];
}

/** The chips of these runs, bottom to top. */
export function chipsOf(runs: readonly Run[]): number[] {
  return runs.flatMap(([colour, count]) =>
    Array<number>(count).fill(COLOUR_INDEX[colour]),
  );
}

/**
 * Object Mother (test data): a Hexa Sort board of radius 2 (19 cells) in a
 * fixed position, the input of the cascade (RN-21 to RN-23). `aBoard` is the
 * neutral actor: the board with the given stacks and nothing else. `build`
 * is the only assembler; it refuses test data that makes no sense: a cell
 * given twice or a stack without chips. A new board on every call, because
 * the cascade changes it.
 */
export class SortBoardMother {
  static aBoard(stacks: readonly StackOn[] = []): Board<ColorStack, HexCoord> {
    return SortBoardMother.build(stacks);
  }

  private static build(
    stacks: readonly StackOn[],
  ): Board<ColorStack, HexCoord> {
    const cells = stacks.map(({ cell }) => cell);
    if (new Set(cells).size !== cells.length) {
      throw new Error('SortBoardMother: refused one cell twice');
    }
    if (stacks.some(({ runs }) => chipsOf(runs).length === 0)) {
      throw new Error('SortBoardMother: refused a stack without chips');
    }
    const geometry = new HexGeometry();
    const board = new Board<ColorStack, HexCoord>(
      BoardShape.ofRadius(geometry, 2),
      geometry,
    );
    for (const { cell, runs } of stacks) {
      board.place(CASCADE_CELLS[cell], ColorStack.of(chipsOf(runs)));
    }
    return board;
  }
}
