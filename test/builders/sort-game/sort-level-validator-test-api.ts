import { LevelBuilder } from '@domain/content/level-builder';
import type { LevelValidationResult } from '@domain/content/level-validator';
import { BoardShape } from '@domain/engine/board/board-shape';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import { HexGeometry } from '@domain/engine/hex/hex-geometry';
import { createHexSortLevelValidator } from '@domain/variants/hexa-sort/hex-sort-level-validator';
import type { SortSpecReading } from '@domain/variants/hexa-sort/sort-level-validator';

import {
  LEVEL_RADIUS,
  type SortLevelOverrides,
  SortLevelMother,
  THE_CONTRACT_EXAMPLE,
} from './sort-level-mother';

/** The free cell of the contract example that holds its stack. */
const STACK_CELL = { q: 1, r: -1 };

/**
 * Testing API: validating a proposed Hexa Sort level (RN-25, CU-17,
 * `api-contracts.md` §6). `given` records what is wrong with the level;
 * `when` asks the Mother for the level and validates or reads it; `then`
 * checks that it is valid, the typed setup the game starts from, or the
 * path of the one field the author must fix (CU-17).
 */
export class SortLevelValidatorTestAPI {
  private overrides: SortLevelOverrides = {};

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

  // WHEN
  whenTheLevelIsValidated(): this {
    this.result = createHexSortLevelValidator().validate(
      LevelBuilder.fromData(SortLevelMother.aSortLevel(this.overrides)),
    );
    return this;
  }

  whenTheSpecIsRead(): this {
    const level = LevelBuilder.fromData(
      SortLevelMother.aSortLevel(this.overrides),
    );
    this.reading = createHexSortLevelValidator().readSpec(level.spec);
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

  private withSpec(spec: SortLevelOverrides['spec']): this {
    return this.with({ spec: { ...this.overrides.spec, ...spec } });
  }

  private with(overrides: SortLevelOverrides): this {
    this.overrides = { ...this.overrides, ...overrides };
    return this;
  }
}
