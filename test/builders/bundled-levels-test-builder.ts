import * as fs from 'node:fs';
import * as path from 'node:path';

import { LevelBuilder } from '@domain/content/level-builder';
import type { LevelDefinition } from '@domain/content/level-definition';
import type {
  ILevelValidator,
  LevelValidationResult,
} from '@domain/content/level-validator';
import { createHexSortLevelValidator } from '@domain/variants/hexa-sort/hex-sort-level-validator';

/** Where the levels bundled with the app live, one folder per variant. */
const LEVELS_ROOT = path.join(__dirname, '..', '..', 'levels');

/** The validator of each variant with bundled levels (D-16). */
const VALIDATORS: Readonly<Record<string, () => ILevelValidator>> = {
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

  thenEveryLevelIsValid(): void {
    expect(this.results).toEqual(
      this.levels.map(({ file }) => ({ file, result: { valid: true } })),
    );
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
