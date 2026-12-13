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

import {
  type BundledCatalogue,
  BundledLevelsMother,
} from './bundled-levels-mother';

/** Which Mother actor gives the catalogue of the variant under test. */
type CatalogueKind = 'aFitCatalogue' | 'aSortCatalogue';

/** Where the levels bundled with the app live, one folder per variant. */
const LEVELS_ROOT = path.join(__dirname, '..', '..', '..', 'levels');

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
 * validator, so a broken level fails CI before it ships. The files are the
 * subject, so they are read from disk on purpose. A `given…` only records
 * which variant; the `when…` reads the files.
 */
export class BundledLevelsTestAPI {
  private catalogueKind: CatalogueKind | null = null;
  private levels: readonly BundledLevel[] | null = null;
  private results: ReadonlyArray<{
    readonly file: string;
    readonly result: LevelValidationResult;
  }> | null = null;

  givenTheBundledFitLevels(): this {
    this.catalogueKind = 'aFitCatalogue';
    return this;
  }

  givenTheBundledSortLevels(): this {
    this.catalogueKind = 'aSortCatalogue';
    return this;
  }

  /** Reads every `.json` file of the variant's folder, in name order. */
  whenTheyAreRead(): this {
    const { gameId } = this.theCatalogue();
    const folder = path.join(LEVELS_ROOT, gameId);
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
    const { gameId } = this.theCatalogue();
    const createValidator = VALIDATORS[gameId];
    if (createValidator === undefined) {
      throw new Error(`No validator for ${gameId}`);
    }
    const validator = createValidator();
    this.whenTheyAreRead();
    this.results = this.theLevels().map(({ file, level }) => ({
      file,
      result: validator.validate(level),
    }));
    return this;
  }

  /** The folder holds as many levels as the requirement says. */
  thenThereAreAsManyLevelsAsRequired(): this {
    expect(this.theLevels()).toHaveLength(this.theCatalogue().expectedCount);
    return this;
  }

  /**
   * Difficulty never drops (RN-25): each Sort level has at least the colours
   * and the goals of the level before it.
   */
  thenNoSortLevelLowersTheColoursOrGoalsOfThePreviousOne(): this {
    this.theCatalogueIs(BundledLevelsMother.aSortCatalogue().gameId);
    const validator = createHexSortLevelValidator();
    const steps = this.theLevels().map(({ file, level }) => {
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
    return this;
  }

  /**
   * Difficulty grows steadily (RN-19, #84): no Fit level has a smaller
   * figure than the level before it.
   */
  thenNoFitLevelLowersTheFigureSizeOfThePreviousOne(): this {
    this.theCatalogueIs(BundledLevelsMother.aFitCatalogue().gameId);
    const validator = createHexFitLevelValidator();
    const steps = this.theLevels().map(({ file, level }) => {
      const reading = validator.readSpec(level.spec);
      if (!reading.valid) throw new Error(`${file} is not a valid Fit level`);
      return { file, size: reading.spec.figure.size };
    });
    const drops = steps.slice(1).filter((step, index) => {
      const previous = steps[index];
      return previous !== undefined && step.size < previous.size;
    });
    expect(drops).toEqual([]);
    return this;
  }

  thenEveryLevelIsValid(): this {
    const levels = this.theLevels();
    if (this.results === null) {
      throw new Error('BundledLevelsTestAPI: call a when… before a then…');
    }
    expect(
      this.results.map(({ file, result }) => ({ file, valid: result.valid })),
    ).toEqual(levels.map(({ file }) => ({ file, valid: true })));
    return this;
  }

  /** File `level-NN.json` holds the level of order NN, for the right game. */
  thenEachFileHoldsTheLevelOfItsOrder(): this {
    const levels = this.theLevels();
    const { gameId } = this.theCatalogue();
    expect(levels.length).toBeGreaterThan(0);
    expect(
      levels.map(({ file, level }) => ({
        file,
        gameId: level.gameId,
        order: level.order,
      })),
    ).toEqual(
      levels.map((_level, index) => ({
        file: `level-${String(index + 1).padStart(2, '0')}.json`,
        gameId,
        order: index + 1,
      })),
    );
    return this;
  }

  private theCatalogue(): BundledCatalogue {
    if (this.catalogueKind === null) {
      throw new Error('BundledLevelsTestAPI: call a given… first');
    }
    return BundledLevelsMother[this.catalogueKind]();
  }

  private theCatalogueIs(expected: string): void {
    const { gameId } = this.theCatalogue();
    if (gameId !== expected) {
      throw new Error(
        `BundledLevelsTestAPI: this then… needs the ${expected} levels, not ${gameId}`,
      );
    }
  }

  private theLevels(): readonly BundledLevel[] {
    if (this.levels === null) {
      throw new Error('BundledLevelsTestAPI: call a when… before a then…');
    }
    return this.levels;
  }
}
