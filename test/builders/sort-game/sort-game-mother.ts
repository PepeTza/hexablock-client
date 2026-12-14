import { BoardShape } from '@domain/engine/board/board-shape';
import type { ICoord } from '@domain/engine/geometry/coord';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import { HexGeometry } from '@domain/engine/hex/hex-geometry';
import type { ColorStack } from '@domain/variants/hexa-sort/color-stack';
import { createHexSortGame } from '@domain/variants/hexa-sort/hex-sort-game';
import { createSortGame } from '@domain/variants/hexa-sort/sort-game';
import type { SortTrayConfig } from '@domain/variants/hexa-sort/sort-stack-source';

import { GridCoord, SquareGridGeometry } from '../board/square-grid-geometry';
import { ColorStackMother } from './color-stack-mother';
import { LEVEL_RADIUS } from './sort-level-mother';

export type SortGeometry = 'hexagonal' | 'square';

/** The cells a test names; the square grid has only some of them. */
export type SortCell =
  | 'centre'
  | 'east'
  | 'far east'
  | 'west'
  | 'far west'
  | 'south-east'
  | 'far south-west'
  | 'off the board';

/**
 * A stack built around the tray, or given chip by chip (bottom to top):
 * - `matching`: one chip of the tray's top colour on another colour;
 * - `two of another colour`: two chips the tray never joins;
 * - `tower for the tray`: one chip short of a goal in the tray's top colour;
 * - `tower for the tray on a lone colour`: the same, on a base that matches
 *   neither the filler stacks nor what the tray keeps, so the cell stays
 *   filled once the goal is removed;
 * - `tower for the next tray`: the same, for the stack dealt after it;
 * - `tower for the rest of the tray`: completes a goal with what the tray
 *   keeps once its top run moved away (needs a two-colour tray).
 */
export type SortStackKind =
  | 'matching'
  | 'two of another colour'
  | 'tower for the tray'
  | 'tower for the tray on a lone colour'
  | 'tower for the next tray'
  | 'tower for the rest of the tray'
  | readonly number[];

interface SortStackAt {
  readonly cell: SortCell;
  readonly stack: SortStackKind;
}

export interface SortGameOverrides {
  readonly geometry?: SortGeometry;
  readonly seed?: number;
  /** Search a seed whose first tray stack has two colours. */
  readonly twoColourTray?: boolean;
  /** The hexagon's radius (the level spec fixes 2). */
  readonly radius?: number;
  readonly goalTarget?: number;
  readonly tray?: Partial<SortTrayConfig>;
  readonly blocked?: readonly SortCell[];
  readonly stacks?: readonly SortStackAt[];
  /** Every cell but these holds a stack the tray never joins. */
  readonly everyCellFilledBut?: readonly SortCell[];
}

/** The first two stacks the seeded tray deals, and the tray's config. */
export interface TrayDeal {
  readonly first: ColorStack;
  readonly second: ColorStack;
  readonly tray: SortTrayConfig;
}

type SortSession<TCoord extends ICoord> = ReturnType<
  typeof createSortGame<TCoord>
>;

/** A Sort session with the cells the test names and the tray it deals. */
export interface SortPositionOn<
  TCoord extends ICoord,
  TName extends SortGeometry = SortGeometry,
> {
  readonly geometry: TName;
  readonly seed: number;
  readonly game: SortSession<TCoord>;
  readonly cells: ReadonlyMap<SortCell, TCoord>;
  readonly deal: TrayDeal;
}

/** Either geometry, told apart by `geometry`. */
export type SortPosition =
  SortPositionOn<HexCoord, 'hexagonal'> | SortPositionOn<GridCoord, 'square'>;

/** The neutral actor's seed and tray (level spec v1 values). */
export const DEFAULT_SEED = 11;
const DEFAULT_TRAY: SortTrayConfig = {
  colors: 4,
  minHeight: 2,
  maxHeight: 5,
  maxColorsPerStack: 2,
};
/** Far above any test game, so only the tests about the end reach it. */
export const UNREACHABLE_GOALS = 99;
const SEEDS_TO_SEARCH = 1000;

const HEX_CELLS: Readonly<Record<SortCell, readonly [number, number]>> = {
  centre: [0, 0],
  east: [1, 0],
  'far east': [2, 0],
  west: [-1, 0],
  'far west': [-2, 0],
  'south-east': [0, 1],
  'far south-west': [-2, 1],
  'off the board': [3, 0],
};

const SQUARE_CELLS: Partial<Record<SortCell, readonly [number, number]>> = {
  centre: [1, 1],
  east: [2, 1],
  west: [0, 1],
  'off the board': [3, 1],
};

/**
 * Object Mother (test data): Hexa Sort sessions, the aggregate of the
 * variant. `aSortGame` is the neutral actor: an empty hexagonal board of
 * the default radius (2, from `createHexSortGame`), seed 11, a tray of 2 to
 * 5 chips in up to 2 of 4 colours, and a goal target no test reaches by
 * accident. `build` is the only assembler: it
 * reads the tray the seed deals, builds the stacks around it and starts the
 * session (through `createHexSortGame`, or `createSortGame` on the square
 * grid). It refuses test data that makes no sense: a cell the geometry does
 * not have, a stack given twice on one cell, a radius on the square grid, or
 * a two-colour tray together with a fixed seed.
 */
export class SortGameMother {
  static aSortGame(overrides: SortGameOverrides = {}): SortPosition {
    return SortGameMother.build(overrides);
  }

  private static build(data: SortGameOverrides): SortPosition {
    const tray = { ...DEFAULT_TRAY, ...data.tray };
    const seed = seedFor(data, tray);
    const deal = dealOf(seed, tray);
    const goalTarget = data.goalTarget ?? UNREACHABLE_GOALS;

    if ((data.geometry ?? 'hexagonal') === 'hexagonal') {
      const cells = namedCells(HEX_CELLS, ([q, r]) => new HexCoord(q, r));
      const board = BoardShape.ofRadius(
        new HexGeometry(),
        data.radius ?? LEVEL_RADIUS,
      ).coords;
      // The radius goes only when the test gives one, so the neutral actor
      // plays `createHexSortGame`'s own default board.
      const game = createHexSortGame(seed, {
        ...(data.radius === undefined ? {} : { radius: data.radius }),
        blocked: (data.blocked ?? []).map((name) => cellOf(cells, name)),
        initialStacks: stacksOf(data, deal, cells, board),
        tray,
        goalTarget,
      });
      return { geometry: 'hexagonal', seed, game, cells, deal };
    }

    if (data.radius !== undefined) {
      throw new Error('SortGameMother: refused a radius on the square grid');
    }
    const geometry = new SquareGridGeometry();
    const cells = namedCells(SQUARE_CELLS, ([x, y]) => new GridCoord(x, y));
    const game = createSortGame(seed, {
      geometry,
      shape: BoardShape.of(geometry.cells),
      blocked: (data.blocked ?? []).map((name) => cellOf(cells, name)),
      initialStacks: stacksOf(data, deal, cells, geometry.cells),
      tray,
      goalTarget,
    });
    return { geometry: 'square', seed, game, cells, deal };
  }
}

function seedFor(data: SortGameOverrides, tray: SortTrayConfig): number {
  if (data.twoColourTray !== true) return data.seed ?? DEFAULT_SEED;
  if (data.seed !== undefined) {
    throw new Error('SortGameMother: refused a two-colour tray and a seed');
  }
  for (let seed = 1; seed < SEEDS_TO_SEARCH; seed++) {
    if (dealOf(seed, tray).first.withoutTopRun() !== null) return seed;
  }
  throw new Error('SortGameMother: no seed deals a two-colour stack first');
}

/** The tray depends only on the seed and its config, never on the board. */
function dealOf(seed: number, tray: SortTrayConfig): TrayDeal {
  const game = createHexSortGame(seed, { tray, goalTarget: UNREACHABLE_GOALS });
  const [second] = game.state.source.fork().draw(1);
  if (second === undefined)
    throw new Error('SortGameMother: the tray deals no next stack');
  return { first: game.state.tray, second, tray };
}

function stacksOf<TCoord extends ICoord>(
  data: SortGameOverrides,
  deal: TrayDeal,
  cells: ReadonlyMap<SortCell, TCoord>,
  board: readonly TCoord[],
): { cell: TCoord; chips: readonly number[] }[] {
  const given = (data.stacks ?? []).map(({ cell }) => cell);
  if (new Set(given).size !== given.length) {
    throw new Error('SortGameMother: refused one cell twice');
  }
  const named = (data.stacks ?? []).map(({ cell, stack }) => ({
    cell: cellOf(cells, cell),
    chips: chipsOf(stack, deal),
  }));
  if (data.everyCellFilledBut === undefined) return named;
  const left = new Set(
    data.everyCellFilledBut.map((name) => cellOf(cells, name).key()),
  );
  const filler = board
    .filter((cell) => !left.has(cell.key()))
    .map((cell) => ({
      cell,
      chips: ColorStackMother.otherThan(deal.first.top(), deal.tray.colors),
    }));
  return [...named, ...filler];
}

function chipsOf(stack: SortStackKind, deal: TrayDeal): readonly number[] {
  const { first, second, tray } = deal;
  if (typeof stack !== 'string') return stack;
  switch (stack) {
    case 'matching':
      return ColorStackMother.matching(first.top(), tray.colors);
    case 'two of another colour':
      return ColorStackMother.twoOtherThan(first.top(), tray.colors);
    case 'tower for the tray':
      return ColorStackMother.towerOf(first.top(), tray.colors);
    case 'tower for the tray on a lone colour': {
      const filler = ColorStackMother.otherThan(first.top(), tray.colors);
      const kept = first.withoutTopRun()?.top();
      const taken = kept === undefined ? filler : [...filler, kept];
      return ColorStackMother.towerOnALoneColour(
        first.top(),
        taken,
        tray.colors,
      );
    }
    case 'tower for the next tray':
      return ColorStackMother.towerOf(second.top(), tray.colors);
    case 'tower for the rest of the tray': {
      const rest = first.withoutTopRun();
      if (rest === null)
        throw new Error('SortGameMother: the tray needs two colours');
      return ColorStackMother.towerFor(rest.top(), rest.topRun(), tray.colors);
    }
  }
}

function namedCells<TCoord extends ICoord>(
  table: Partial<Record<SortCell, readonly [number, number]>>,
  make: (at: readonly [number, number]) => TCoord,
): ReadonlyMap<SortCell, TCoord> {
  const cells = new Map<SortCell, TCoord>();
  for (const [name, at] of Object.entries(table)) {
    if (at !== undefined && isSortCell(name)) cells.set(name, make(at));
  }
  return cells;
}

function isSortCell(name: string): name is SortCell {
  return name in HEX_CELLS;
}

function cellOf<TCoord extends ICoord>(
  cells: ReadonlyMap<SortCell, TCoord>,
  name: SortCell,
): TCoord {
  const cell = cells.get(name);
  if (cell === undefined)
    throw new Error(`SortGameMother: refused ${name}, which this board lacks`);
  return cell;
}
