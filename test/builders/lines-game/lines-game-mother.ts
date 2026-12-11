import { BoardShape } from '@domain/engine/board/board-shape';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import { createLinesGame } from '@domain/variants/hexa-lines/lines-game';

/** A cell of the board, as `[q, r]`. */
export type CellAt = readonly [number, number];

/** A shape of the catalog the deal favours, as `[shape id, weight]`. */
export type ShapeWeight = readonly [string, number];

export interface LinesGameOverrides {
  readonly seed?: number;
  readonly boardRadius?: number;
  /** An explicit figure; it wins over `boardRadius`. */
  readonly boardCells?: readonly CellAt[];
  readonly traySize?: number;
  readonly placedColor?: string;
  readonly shapeWeights?: readonly ShapeWeight[];
}

export type LinesGame = ReturnType<typeof createLinesGame>;

/** The neutral actor's seed; the Testing API reads it from here. */
export const DEFAULT_SEED = 42;

/** The one-cell shape of the hexagonal catalog. */
export const MONOMINO = 'p1-01';
/** A two-cell shape of the hexagonal catalog. */
export const DOMINO = 'p2-01';
/** A five-cell shape of the hexagonal catalog. */
export const PENTOMINO = 'p5-01';

/**
 * Object Mother (test data): Hexa Lines game sessions, the aggregate of the
 * variant. `aLinesGame` is the neutral actor: a seeded game on the default
 * board and tray. `build` is the only place that turns primitives into
 * coordinates and weights and starts the session (with the seed alone when
 * nothing else is configured); the game's own rules refuse an invalid
 * configuration (RangeError), and `build` refuses test data that makes no
 * sense (one cell twice in the figure).
 */
export class LinesGameMother {
  static aLinesGame(overrides: LinesGameOverrides = {}): LinesGame {
    return LinesGameMother.build({ seed: DEFAULT_SEED, ...overrides });
  }

  private static build(data: LinesGameOverrides): LinesGame {
    const cells = data.boardCells;
    if (
      cells !== undefined &&
      new Set(cells.map(([q, r]) => `${q},${r}`)).size !== cells.length
    ) {
      throw new Error('LinesGameMother: refused one cell twice in the figure');
    }
    const { seed = DEFAULT_SEED, ...configuration } = data;
    if (Object.values(configuration).every((value) => value === undefined)) {
      return createLinesGame(seed);
    }
    return createLinesGame(seed, undefined, {
      boardShape:
        cells === undefined
          ? undefined
          : BoardShape.of(cells.map(([q, r]) => new HexCoord(q, r))),
      boardRadius: data.boardRadius,
      traySize: data.traySize,
      placedColor: data.placedColor,
      weights:
        data.shapeWeights === undefined
          ? undefined
          : new Map(data.shapeWeights),
    });
  }
}
