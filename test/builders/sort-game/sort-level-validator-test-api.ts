import { LevelBuilder } from '@domain/content/level-builder';
import type {
  ILevelValidator,
  LevelValidationResult,
} from '@domain/content/level-validator';
import { BoardShape } from '@domain/engine/board/board-shape';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import { HexGeometry } from '@domain/engine/hex/hex-geometry';
import { createHexSortLevelValidator } from '@domain/variants/hexa-sort/hex-sort-level-validator';
import {
  SortLevelValidator,
  type SortSpecReading,
} from '@domain/variants/hexa-sort/sort-level-validator';

import { TwoCellLineGeometry } from '../board/two-cell-geometry';
import {
  LEVEL_RADIUS,
  type SortLevelOverrides,
  SortLevelMother,
  THE_CONTRACT_EXAMPLE,
} from './sort-level-mother';

/** The free cell of the contract example that holds its stack. */
const STACK_CELL = { q: 1, r: -1 };

export type SortValidatorCell =
  | 'centre'
  | 'east'
  | 'far east'
  | 'west'
  | 'south-east'
  | 'first line cell'
  | 'second line cell';

type HexCellName = Exclude<
  SortValidatorCell,
  'first line cell' | 'second line cell'
>;

const HEX_CELLS: Readonly<
  Record<HexCellName, { readonly q: number; readonly r: number }>
> = {
  centre: { q: 0, r: 0 },
  east: { q: 1, r: 0 },
  'far east': { q: 2, r: 0 },
  west: { q: -1, r: 0 },
  'south-east': { q: 0, r: 1 },
};

const LINE_CELLS: Readonly<
  Record<'first line cell' | 'second line cell', number>
> = {
  'first line cell': 0,
  'second line cell': 1,
};

interface InitialStackInput {
  readonly cell: SortValidatorCell;
  readonly chips: readonly unknown[];
}

/**
 * Testing API: validating a proposed Hexa Sort level (RN-25, CU-17,
 * `api-contracts.md` §6). `given` records what is wrong with the level;
 * `when` asks the Mother for the level and validates or reads it; `then`
 * checks that it is valid, the typed setup the game starts from, or the
 * path of the one field the author must fix (CU-17).
 */
export class SortLevelValidatorTestAPI {
  private overrides: SortLevelOverrides = {};
  private clearAt: number | undefined = undefined;
  private onTheTwoCellLine = false;
  private stackEntries: readonly InitialStackInput[] | null = null;
  private blockedCleared = false;

  private result: LevelValidationResult | null = null;
  private reading: SortSpecReading<HexCoord> | null = null;

  // GIVEN
  givenAnotherVariant(): this {
    return this.with({ gameId: 'hexa-fit' });
  }

  givenAnotherSchemaVersion(): this {
    return this.with({ schemaVersion: 2 });
  }

  givenAnUnknownSpecField(): this {
    return this.with({ extraSpecFields: { notes: 'extra' } });
  }

  givenNoGoals(): this {
    return this.with({ missingSpecFields: ['goals'] });
  }

  givenBlockedCellsThatAreNotAList(): this {
    return this.withSpec({ blocked: null });
  }

  givenInitialStacksThatAreNotAList(): this {
    return this.withSpec({ initialStacks: 'none' });
  }

  givenAStackWhoseChipsAreNotAList(): this {
    return this.withSpec({ initialStacks: [{ cell: STACK_CELL, chips: 3 }] });
  }

  givenTheRadius(radius: number): this {
    return this.withSpec({ radius });
  }

  givenTheColours(colors: number): this {
    return this.withSpec({ colors });
  }

  givenABlockedCellWithAThirdCoordinate(): this {
    return this.withSpec({ blocked: [{ q: 0, r: 0, s: 0 }] });
  }

  givenABlockedCellOutsideTheBoard(): this {
    return this.withSpec({ blocked: [{ q: 3, r: 0 }] });
  }

  /** A stack on the contract example's blocked cell. */
  givenAStackOnTheBlockedCell(): this {
    return this.withSpec({
      initialStacks: [{ cell: THE_CONTRACT_EXAMPLE.blocked[0], chips: [0] }],
    });
  }

  givenAStackWithAnUnknownField(): this {
    return this.withSpec({
      initialStacks: [{ cell: STACK_CELL, chips: [0], height: 1 }],
    });
  }

  /** The level's only stack holds these chips, bottom to top. */
  givenAStackOf(chips: readonly unknown[]): this {
    return this.withSpec({ initialStacks: [{ cell: STACK_CELL, chips }] });
  }

  /** Replaces these fields of the tray; the others keep their value. */
  givenTheTray(tray: Readonly<Record<string, unknown>>): this {
    return this.with({ tray });
  }

  givenTheGoals(goals: number): this {
    return this.withSpec({ goals });
  }

  /** Every cell of the board is blocked but the one of the stack. */
  givenEveryFreeCellIsBlocked(): this {
    const stack = new HexCoord(STACK_CELL.q, STACK_CELL.r).key();
    return this.withSpec({
      blocked: BoardShape.ofRadius(new HexGeometry(), LEVEL_RADIUS)
        .coords.filter((cell) => cell.key() !== stack)
        .map(({ q, r }) => ({ q, r })),
    });
  }

  givenTheClearingThreshold(clearAt: number): this {
    this.clearAt = clearAt;
    return this;
  }

  givenNoBlockedCells(): this {
    this.blockedCleared = true;
    return this.withSpec({ blocked: [] });
  }

  givenTheBlockedCell(cell: HexCellName): this {
    return this.withSpec({ blocked: [HEX_CELLS[cell]] });
  }

  givenTheInitialStacks(...stacks: readonly InitialStackInput[]): this {
    this.stackEntries = stacks;
    return this;
  }

  /** Uses a non-hexagonal two-cell line geometry instead of hexagons. */
  givenTheTwoCellLineGeometry(): this {
    this.onTheTwoCellLine = true;
    return this;
  }

  // WHEN
  whenTheLevelIsValidated(): this {
    this.result = this.buildValidator().validate(
      LevelBuilder.fromData(SortLevelMother.aSortLevel(this.buildOverrides())),
    );
    return this;
  }

  whenTheSpecIsRead(): this {
    const level = LevelBuilder.fromData(
      SortLevelMother.aSortLevel(this.buildOverrides()),
    );
    this.reading = createHexSortLevelValidator(this.clearAt).readSpec(
      level.spec,
    );
    return this;
  }

  // THEN
  thenTheLevelIsValid(): this {
    expect(this.result).toEqual({ valid: true });
    return this;
  }

  /** Exactly one error, at the path of the field to fix (CU-17). */
  thenTheRefusalNames(field: string): this {
    expect(this.result).toMatchObject({ valid: false, errors: [{ field }] });
    return this;
  }

  /** The cells, the tray and the goals of the contract example, typed. */
  thenTheReadingMatchesTheLevel(): this {
    const { blocked, initialStacks, colors, tray, goals } =
      THE_CONTRACT_EXAMPLE;
    expect(this.reading).toEqual({
      valid: true,
      spec: {
        radius: 2,
        blocked: blocked.map(({ q, r }) => new HexCoord(q, r)),
        initialStacks: initialStacks.map(({ cell, chips }) => ({
          cell: new HexCoord(cell.q, cell.r),
          chips,
        })),
        tray: {
          colors,
          minHeight: tray.minHeight,
          maxHeight: tray.maxHeight,
          maxColorsPerStack: tray.maxColorsPerStack,
        },
        goalTarget: goals,
      },
    });
    return this;
  }

  private buildValidator(): ILevelValidator {
    if (!this.onTheTwoCellLine) {
      return createHexSortLevelValidator(this.clearAt);
    }
    const geometry = new TwoCellLineGeometry();
    return new SortLevelValidator(
      (raw) => geometry.cells.find((cell) => cell.column === raw) ?? null,
      () => BoardShape.of(geometry.cells),
      (cell) => geometry.neighbours(cell),
      this.clearAt,
    );
  }

  private buildOverrides(): SortLevelOverrides {
    const spec: Record<string, unknown> = { ...this.overrides.spec };
    if (
      this.onTheTwoCellLine &&
      !this.blockedCleared &&
      spec.blocked === undefined
    ) {
      spec.blocked = [];
    }
    if (this.stackEntries !== null) {
      spec.initialStacks = this.stackEntries.map(({ cell, chips }) => ({
        cell: this.resolveCell(cell),
        chips,
      }));
    } else if (this.onTheTwoCellLine && spec.initialStacks === undefined) {
      spec.initialStacks = [{ cell: 0, chips: [0, 1] }];
    }
    return { ...this.overrides, spec };
  }

  private resolveCell(cell: SortValidatorCell): unknown {
    if (this.onTheTwoCellLine) {
      if (cell !== 'first line cell' && cell !== 'second line cell') {
        throw new Error(
          `SortLevelValidatorTestAPI: ${cell} is not on the two-cell line`,
        );
      }
      return LINE_CELLS[cell];
    }
    if (cell === 'first line cell' || cell === 'second line cell') {
      throw new Error(
        `SortLevelValidatorTestAPI: ${cell} is not a hexagonal cell`,
      );
    }
    return HEX_CELLS[cell];
  }

  private withSpec(spec: SortLevelOverrides['spec']): this {
    return this.with({ spec: { ...this.overrides.spec, ...spec } });
  }

  private with(overrides: SortLevelOverrides): this {
    this.overrides = { ...this.overrides, ...overrides };
    return this;
  }
}
