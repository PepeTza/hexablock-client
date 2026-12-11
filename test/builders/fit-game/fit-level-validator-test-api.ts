import { LevelBuilder } from '@domain/content/level-builder';
import type { ICoord } from '@domain/engine/geometry/coord';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import { PieceCatalog } from '@domain/engine/pieces/piece-catalog';
import { PieceShape } from '@domain/engine/pieces/piece-shape';
import {
  FitLevelValidator,
  type FitSpecReading,
} from '@domain/variants/hexa-fit/fit-level-validator';
import type { FitSolutionPlacement } from '@domain/variants/hexa-fit/fit-solver';
import { createHexFitLevelValidator } from '@domain/variants/hexa-fit/hex-fit-level-validator';

import { TwoCellLineGeometry } from '../board/two-cell-geometry';
import { type FitLevelOverrides, FitLevelMother } from './fit-level-mother';

/** Catalog ids of the hexagonal pieces the scenarios use. */
const SINGLE = 'p1-01';
const BENT_TRIPLE = 'p3-01';

type Validation =
  | {
      readonly valid: true;
      readonly solution: readonly FitSolutionPlacement<ICoord>[];
    }
  | {
      readonly valid: false;
      readonly errors: readonly {
        readonly field: string;
        readonly message: string;
      }[];
    };

/**
 * Testing API: validating a proposed Hexa Fit level (RN-13, CU-17). `given`
 * records what is wrong with the level, or what kind of cover it needs, or
 * that it runs on a non-hexagonal geometry; `when` asks the Mother for the
 * level and validates or reads it; `then` checks the cover the solver found,
 * the typed reading, or the path of the field the author must fix (CU-17).
 */
export class FitLevelValidatorTestAPI {
  private overrides: FitLevelOverrides = {};
  private onTheTwoCellLine = false;
  private rawSpec: { readonly value: unknown } | null = null;

  private result: Validation | null = null;
  private reading: FitSpecReading<HexCoord> | null = null;
  private expectedCells: readonly string[] = [];
  private pieceCount = 0;

  // GIVEN
  givenAnUnknownSpecField(): this {
    return this.with({ extraSpecFields: { notes: 'extra' } });
  }

  givenACellWithAThirdCoordinate(): this {
    return this.with({ figure: [{ q: 0, r: 0, s: 0 }], pieces: [SINGLE] });
  }

  givenAThirdStarThreshold(): this {
    return this.with({
      starThresholds: { twoStars: 600, threeStars: 850, oneStar: 0 },
    });
  }

  givenAnotherVariant(): this {
    return this.with({ gameId: 'hexa-sort' });
  }

  givenAnotherSchemaVersion(): this {
    return this.with({ schemaVersion: 2 });
  }

  givenAFigureThatIsNotAList(): this {
    return this.with({ figure: { q: 0, r: 0 } });
  }

  givenAPieceThatIsNotACatalogId(): this {
    return this.with({ figure: [{ q: 0, r: 0 }], pieces: [42] });
  }

  givenAPieceMissingFromTheCatalog(): this {
    return this.with({ figure: [{ q: 0, r: 0 }], pieces: ['p9-99'] });
  }

  givenMorePieceAreaThanFigure(): this {
    return this.with({ figure: [{ q: 0, r: 0 }], pieces: [BENT_TRIPLE] });
  }

  givenTwoCellsThatDoNotTouch(): this {
    return this.with({
      figure: [
        { q: 0, r: 0 },
        { q: 2, r: 0 },
      ],
      pieces: [SINGLE, SINGLE],
    });
  }

  givenACellTwice(): this {
    return this.with({
      figure: [
        { q: 0, r: 0 },
        { q: 0, r: 0 },
      ],
      pieces: [SINGLE, SINGLE],
    });
  }

  givenTheStarThresholds(twoStars: number, threeStars: number): this {
    return this.with({ starThresholds: { twoStars, threeStars } });
  }

  /** A straight row of three: the bent triple has the area but not the shape. */
  givenAFigureNoPieceCanCover(): this {
    return this.with({
      figure: [
        { q: 0, r: 0 },
        { q: 1, r: 0 },
        { q: 2, r: 0 },
      ],
      pieces: [BENT_TRIPLE],
    });
  }

  /** The bent triple turned twice, away from the centre. */
  givenAFigureOnlyATurnedPieceCovers(): this {
    return this.with({
      figure: [
        { q: 4, r: -2 },
        { q: 4, r: -1 },
        { q: 5, r: -3 },
      ],
      pieces: [BENT_TRIPLE],
    });
  }

  givenTwoCopiesOfTheSamePiece(): this {
    return this.with({
      figure: [
        { q: 0, r: 0 },
        { q: 1, r: 0 },
      ],
      pieces: [SINGLE, SINGLE],
    });
  }

  /** The validator gets the two-cell line, its own catalog and parser. */
  givenTheTwoCellLineGeometry(): this {
    this.onTheTwoCellLine = true;
    return this.with({ figure: [0, 1], pieces: ['single', 'single'] });
  }

  /** The spec is this value instead of a level's spec. */
  givenTheSpecIs(value: unknown): this {
    this.rawSpec = { value };
    return this;
  }

  // WHEN
  whenTheLevelIsValidated(): this {
    const level = LevelBuilder.fromData(
      FitLevelMother.aFitLevel(this.overrides),
    );
    const spec = level.spec;
    this.pieceCount = Array.isArray(spec.pieces) ? spec.pieces.length : 0;
    if (this.onTheTwoCellLine) {
      const geometry = new TwoCellLineGeometry();
      const validator = new FitLevelValidator(
        geometry,
        PieceCatalog.of(
          [PieceShape.of('single', [geometry.origin], geometry)],
          1,
        ),
        (raw: unknown) =>
          geometry.cells.find((cell) => cell.column === raw) ?? null,
      );
      this.expectedCells = geometry.cells.map((cell) => cell.key());
      this.result = validator.validate(level);
    } else {
      this.expectedCells = hexKeys(spec.figure);
      this.result = createHexFitLevelValidator().validate(level);
    }
    return this;
  }

  whenTheSpecIsValidated(): this {
    if (this.rawSpec === null)
      throw new Error('FitLevelValidatorTestAPI: no raw spec was given');
    this.result = createHexFitLevelValidator().validateSpec(this.rawSpec.value);
    return this;
  }

  whenTheSpecIsRead(): this {
    const level = LevelBuilder.fromData(
      FitLevelMother.aFitLevel(this.overrides),
    );
    this.reading = createHexFitLevelValidator().readSpec(level.spec);
    return this;
  }

  // THEN
  /** Refused with one error, at the path the admin panel shows (CU-17). */
  thenTheRefusalNames(fieldPath: string): this {
    const result = this.validated();
    expect(result.valid).toBe(false);
    if (result.valid) return this;
    expect(result.errors.map(({ field }) => field)).toEqual([fieldPath]);
    expect(result.errors.every(({ message }) => message.length > 0)).toBe(true);
    return this;
  }

  /**
   * Valid, and the solution uses every piece once to cover every cell once,
   * each piece anchored on one of the cells it covers.
   */
  thenTheSolutionCoversTheFigure(): this {
    const result = this.validated();
    if (!result.valid)
      throw new Error(`Refused: ${JSON.stringify(result.errors)}`);
    const indexes = result.solution.map(({ pieceIndex }) => pieceIndex);
    const covered = result.solution.flatMap(({ cells }) =>
      cells.map((cell) => cell.key()),
    );
    expect([...indexes].sort()).toEqual([...Array(this.pieceCount).keys()]);
    expect([...covered].sort()).toEqual([...this.expectedCells].sort());
    expect(
      result.solution.every(({ anchor, cells }) =>
        cells.some((cell) => cell.key() === anchor.key()),
      ),
    ).toBe(true);
    return this;
  }

  /** The figure, the pieces and the thresholds come back typed, as given. */
  thenTheReadingMatchesTheLevel(): this {
    const spec = FitLevelMother.aFitLevel(this.overrides).spec;
    const raw = isRecord(spec) ? spec : {};
    if (this.reading === null || !this.reading.valid)
      throw new Error('FitLevelValidatorTestAPI: the spec was not read');
    const read = this.reading.spec;
    expect(read.figure.coords.map((cell) => cell.key()).sort()).toEqual(
      hexKeys(raw.figure).sort(),
    );
    expect(read.pieces.map((piece) => piece.shape.id)).toEqual(raw.pieces);
    expect(read.starThresholds).toEqual(raw.starThresholds);
    return this;
  }

  private with(overrides: FitLevelOverrides): this {
    this.overrides = { ...this.overrides, ...overrides };
    return this;
  }

  private validated(): Validation {
    if (this.result === null)
      throw new Error('FitLevelValidatorTestAPI: nothing was validated');
    return this.result;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The keys of a figure written as `{ q, r }` cells. */
function hexKeys(figure: unknown): string[] {
  if (!Array.isArray(figure)) return [];
  return figure.map((cell: unknown) => {
    if (
      !isRecord(cell) ||
      typeof cell.q !== 'number' ||
      typeof cell.r !== 'number'
    )
      throw new Error(
        'FitLevelValidatorTestAPI: a figure cell is not { q, r }',
      );
    return new HexCoord(cell.q, cell.r).key();
  });
}
