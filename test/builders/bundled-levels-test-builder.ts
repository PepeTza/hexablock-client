import * as fs from 'node:fs';
import * as path from 'node:path';

import { LevelBuilder } from '@domain/content/level-builder';
import type { LevelDefinition } from '@domain/content/level-definition';
import type {
  ILevelValidator,
  LevelValidationResult,
} from '@domain/content/level-validator';
import { createHexFitLevelValidator } from '@domain/variants/hexa-fit/hex-fit-level-validator';
import { createHexSortLevelValidator } from '@domain/variants/hexa-sort/hex-sort-level-validator';

/** Where the levels bundled with the app live, one folder per variant. */
const LEVELS_ROOT = path.join(__dirname, '..', '..', 'levels');

/** The validator of each variant with bundled levels (D-16). */
const VALIDATORS: Readonly<Record<string, () => ILevelValidator>> = {
  'hexa-fit': createHexFitLevelValidator,
  'hexa-sort': createHexSortLevelValidator,
};

interface BundledLevel {
  readonly file: string;
  readonly level: LevelDefinition;
}

/**
 * Testing API for the bundled level files (`design-level` skill §4): every
 * file of a variant's folder is read and checked with the game's own
 * validator, so a broken level fails CI before it ships.
 */
export class BundledLevelsTestBuilder {
  private gameId = '';
  private levels: readonly BundledLevel[] = [];
  private results: ReadonlyArray<{
    readonly file: string;
    readonly result: LevelValidationResult;
  }> = [];

  givenTheBundledLevelsOf(gameId: string): this {
    this.gameId = gameId;
    return this;
  }

  /** Reads every `.json` file of the variant's folder, in name order. */
  whenTheyAreRead(): this {
    const folder = path.join(LEVELS_ROOT, this.gameId);
    this.levels = fs
      .readdirSync(folder)
      .filter((file) => file.endsWith('.json'))
      .sort()
      .map((file) => ({
        file,
        level: LevelBuilder.fromData(
          JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8')),
        ),
      }));
    return this;
  }

  whenTheyAreValidated(): this {
    const createValidator = VALIDATORS[this.gameId];
    if (createValidator === undefined) {
      throw new Error(`No validator for ${this.gameId}`);
    }
    const validator = createValidator();
    this.whenTheyAreRead();
    this.results = this.levels.map(({ file, level }) => ({
      file,
      result: validator.validate(level),
    }));
    return this;
  }

  thenThereAre(count: number): void {
    expect(this.levels).toHaveLength(count);
  }

  /**
   * Difficulty never drops (RN-25): each Sort level has at least the colours
   * and the goals of the level before it.
   */
  thenNoSortLevelLowersTheColoursOrGoalsOfThePreviousOne(): void {
    const validator = createHexSortLevelValidator();
    const steps = this.levels.map(({ file, level }) => {
      const reading = validator.readSpec(level.spec);
      if (!reading.valid) throw new Error(`${file} is not a valid Sort level`);
      return {
        file,
        colors: reading.spec.tray.colors,
        goals: reading.spec.goalTarget,
      };
    });
    const drops = steps.slice(1).filter((step, index) => {
      const previous = steps[index];
      return (
        previous !== undefined &&
        (step.colors < previous.colors || step.goals < previous.goals)
      );
    });
    expect(drops).toEqual([]);
  }

  /**
   * Difficulty grows steadily (RN-19, #84): no Fit level has a smaller
   * figure than the level before it.
   */
  thenNoFitLevelLowersTheFigureSizeOfThePreviousOne(): void {
    const validator = createHexFitLevelValidator();
    const steps = this.levels.map(({ file, level }) => {
      const reading = validator.readSpec(level.spec);
      if (!reading.valid) throw new Error(`${file} is not a valid Fit level`);
      return { file, size: reading.spec.figure.size };
    });
    const drops = steps.slice(1).filter((step, index) => {
      const previous = steps[index];
      return previous !== undefined && step.size < previous.size;
    });
    expect(drops).toEqual([]);
  }

  thenEveryLevelIsValid(): void {
    expect(
      this.results.map(({ file, result }) => ({ file, valid: result.valid })),
    ).toEqual(this.levels.map(({ file }) => ({ file, valid: true })));
  }

  /** File `level-NN.json` holds the level of order NN, for the right game. */
  thenEachFileHoldsTheLevelOfItsOrder(): void {
    expect(this.levels.length).toBeGreaterThan(0);
    expect(
      this.levels.map(({ file, level }) => ({
        file,
        gameId: level.gameId,
        order: level.order,
      })),
    ).toEqual(
      this.levels.map((_level, index) => ({
        file: `level-${String(index + 1).padStart(2, '0')}.json`,
        gameId: this.gameId,
        order: index + 1,
      })),
    );
  }
}
