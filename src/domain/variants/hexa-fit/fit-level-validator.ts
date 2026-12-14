import type { LevelDefinition } from '../../content/level-definition';
import type {
  ILevelValidator,
  LevelValidationResult,
} from '../../content/level-validator';
import { BoardShape } from '../../engine/board/board-shape';
import type { IBoardGeometry } from '../../engine/geometry/board-geometry';
import type { ICoord } from '../../engine/geometry/coord';
import { isRecord } from '../../engine/guards/type-guards';
import type { PieceCatalog } from '../../engine/pieces/piece-catalog';
import { Piece } from '../../engine/pieces/piece';
import { solveFitFigure, type FitSolutionPlacement } from './fit-solver';

/** Score thresholds (points) for earning 2 and 3 stars on a Fit level. */
export interface FitStarThresholds {
  readonly twoStars: number;
  readonly threeStars: number;
}

/** A Hexa Fit level read from its spec: the figure, pieces and star thresholds. */
export interface FitLevelSpec<TCoord extends ICoord> {
  readonly figure: BoardShape<TCoord>;
  readonly pieces: readonly Piece<TCoord>[];
  readonly starThresholds: FitStarThresholds;
}

type Invalid = Extract<LevelValidationResult, { readonly valid: false }>;

/** Result of reading and solving a proposed Fit v1 spec. */
export type FitSpecReading<TCoord extends ICoord> =
  | {
      readonly valid: true;
      readonly spec: FitLevelSpec<TCoord>;
      readonly solution: readonly FitSolutionPlacement<TCoord>[];
    }
  | Invalid;

type Result<TCoord extends ICoord> =
  | {
      readonly valid: true;
      readonly solution: readonly FitSolutionPlacement<TCoord>[];
    }
  | Invalid;

const MAX_CACHED_COVERS = 128;

function invalid(field: string, message: string) {
  return { valid: false as const, errors: [{ field, message }] };
}

function coverCacheKey<TCoord extends ICoord>(
  cells: readonly TCoord[],
  pieces: readonly Piece<TCoord>[],
): string {
  return JSON.stringify([
    cells.map((cell) => cell.key()).sort(),
    pieces.map((piece) => piece.shape.id),
  ]);
}

/** Validates the proposed Fit v1 payload and searches for a cover (RN-13). */
export class FitLevelValidator<
  TCoord extends ICoord,
> implements ILevelValidator<readonly FitSolutionPlacement<TCoord>[]> {
  private readonly covers = new Map<
    string,
    readonly FitSolutionPlacement<TCoord>[]
  >();

  constructor(
    private readonly geometry: IBoardGeometry<TCoord>,
    private readonly catalog: PieceCatalog<TCoord>,
    private readonly readCell: (value: unknown) => TCoord | null,
  ) {}

  validate(level: LevelDefinition): Result<TCoord> {
    if (level.gameId !== 'hexa-fit')
      return invalid('gameId', 'Expected hexa-fit');
    if (level.schemaVersion !== 1) {
      return invalid('schemaVersion', 'Expected version 1');
    }

    return this.validateSpec(level.spec);
  }

  /** Validate a Fit v1 spec payload before or after publication (RN-13). */
  validateSpec(spec: unknown): Result<TCoord> {
    const reading = this.readAndSolve(spec, false);
    return reading.valid
      ? { valid: true, solution: reading.solution }
      : reading;
  }

  /** Reads a Fit v1 spec into its typed figure, pieces and star thresholds. */
  readSpec(spec: unknown): FitSpecReading<TCoord> {
    return this.readAndSolve(spec, true);
  }

  private readAndSolve(
    spec: unknown,
    useCachedCover: boolean,
  ): FitSpecReading<TCoord> {
    if (!isRecord(spec)) {
      return invalid('spec', 'Expected a JSON object');
    }
    if (
      Object.keys(spec).some(
        (key) =>
          key !== 'figure' && key !== 'pieces' && key !== 'starThresholds',
      )
    ) {
      return invalid('spec', 'Expected only figure, pieces and starThresholds');
    }
    const { figure, pieces, starThresholds } = spec;
    if (!Array.isArray(figure) || figure.length === 0) {
      return invalid('spec.figure', 'Expected a non-empty array');
    }

    const cells: TCoord[] = [];
    for (const [index, value] of figure.entries()) {
      const cell = this.readCell(value);
      if (cell === null)
        return invalid(`spec.figure[${index}]`, 'Expected a valid coordinate');
      cells.push(cell);
    }
    if (!this.isConnected(cells)) {
      return invalid(
        'spec.figure',
        'Expected a connected set of distinct cells',
      );
    }

    if (!Array.isArray(pieces) || pieces.length === 0) {
      return invalid('spec.pieces', 'Expected a non-empty array');
    }
    const resolved: Piece<TCoord>[] = [];
    for (const [index, id] of pieces.entries()) {
      if (typeof id !== 'string')
        return invalid(`spec.pieces[${index}]`, 'Expected a catalog ID');
      try {
        resolved.push(Piece.of(this.catalog.get(id)));
      } catch {
        return invalid(`spec.pieces[${index}]`, 'Unknown catalog ID');
      }
    }
    if (
      resolved.reduce((area, piece) => area + piece.shape.size, 0) !==
      cells.length
    ) {
      return invalid(
        'spec.pieces',
        'Total piece area must equal the figure area',
      );
    }
    if (!isRecord(starThresholds) || Object.keys(starThresholds).length !== 2) {
      return invalid('spec.starThresholds', 'Expected two score thresholds');
    }
    const { twoStars, threeStars } = starThresholds;
    if (
      typeof twoStars !== 'number' ||
      typeof threeStars !== 'number' ||
      !Number.isSafeInteger(twoStars) ||
      !Number.isSafeInteger(threeStars) ||
      twoStars <= 0 ||
      threeStars <= twoStars
    ) {
      return invalid(
        'spec.starThresholds',
        'Expected increasing positive integers',
      );
    }

    const cacheKey = coverCacheKey(cells, resolved);
    const solution = this.resolveSolution(
      cells,
      resolved,
      cacheKey,
      useCachedCover,
    );
    return solution === null
      ? invalid('spec.figure', 'No exact cover exists for the supplied pieces')
      : {
          valid: true,
          spec: {
            figure: BoardShape.of(cells),
            pieces: resolved,
            starThresholds: { twoStars, threeStars },
          },
          solution,
        };
  }

  private resolveSolution(
    cells: readonly TCoord[],
    pieces: readonly Piece<TCoord>[],
    cacheKey: string,
    useCachedCover: boolean,
  ): readonly FitSolutionPlacement<TCoord>[] | null {
    if (useCachedCover) {
      const cached = this.covers.get(cacheKey);
      if (cached !== undefined) {
        this.covers.delete(cacheKey);
        this.covers.set(cacheKey, cached);
        return cached;
      }
    }

    const solved = solveFitFigure(cells, pieces);
    if (solved === null) return null;

    if (this.covers.has(cacheKey)) {
      this.covers.delete(cacheKey);
    } else if (this.covers.size >= MAX_CACHED_COVERS) {
      const oldest = this.covers.keys().next();
      if (!oldest.done) {
        this.covers.delete(oldest.value);
      }
    }
    this.covers.set(cacheKey, solved);
    return solved;
  }

  private isConnected(cells: readonly TCoord[]): boolean {
    const first = cells[0];
    const remaining = new Set(cells.map((cell) => cell.key()));
    if (first === undefined || remaining.size !== cells.length) return false;

    const queued = [first];
    remaining.delete(first.key());
    for (const cell of queued) {
      for (const neighbour of this.geometry.neighbours(cell)) {
        if (remaining.delete(neighbour.key())) queued.push(neighbour);
      }
    }
    return remaining.size === 0;
  }
}
