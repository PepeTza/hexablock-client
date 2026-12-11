import { LevelBuilder } from '@domain/content/level-builder';
import type { LevelDefinition } from '@domain/content/level-definition';

import {
  type LevelData,
  type LevelDataOverrides,
  LevelDataMother,
} from './level-data-mother';

type LevelKind =
  'aLevelData' | 'aLevelOfAnUnknownVariant' | 'aLevelWithACyclicSpec';

/** Something a test can be refused with: an error class such as `TypeError`. */
type ErrorType = abstract new (...args: never[]) => Error;

/**
 * Testing API: building a published level from decoded JSON (RN-37, CU-17).
 * `given` records which level, which field is malformed, or that the JSON is
 * not an object at all; `when` asks the Mother for it and builds; `then`
 * checks the level, or the refusal by error type and by the path of the
 * invalid field, which the admin panel shows to the author (CU-17).
 */
export class LevelBuilderTestAPI {
  private kind: LevelKind = 'aLevelData';
  private readonly overrides: {
    -readonly [K in keyof LevelDataOverrides]: LevelDataOverrides[K];
  } = {};
  private notAnObject: { readonly value: unknown } | null = null;

  private input: LevelData | null = null;
  private level: LevelDefinition | null = null;
  private error: unknown = null;

  // GIVEN
  givenALevelOfAnUnknownVariant(): this {
    this.kind = 'aLevelOfAnUnknownVariant';
    return this;
  }

  givenASpecThatContainsItself(): this {
    this.kind = 'aLevelWithACyclicSpec';
    return this;
  }

  givenTheField(field: keyof LevelDataOverrides, value: unknown): this {
    this.overrides[field] = value;
    return this;
  }

  givenTheDecodedJsonIs(value: null | readonly unknown[]): this {
    this.notAnObject = { value };
    return this;
  }

  // WHEN
  whenTheLevelIsBuilt(): this {
    const data =
      this.notAnObject === null ? this.levelData() : this.notAnObject.value;
    try {
      this.level = LevelBuilder.fromData(data);
    } catch (error) {
      this.error = error;
    }
    return this;
  }

  /** Builds the level, then changes the decoded JSON it was built from. */
  whenTheInputChangesAfterTheLevelIsBuilt(): this {
    this.whenTheLevelIsBuilt();
    const spec = this.levelData().spec;
    const entries: unknown = isRecord(spec) ? spec.example : undefined;
    const first: unknown = Array.isArray(entries) ? entries[0] : undefined;
    if (!Array.isArray(entries) || !isRecord(first)) {
      throw new Error(
        'LevelBuilderTestAPI: the spec has no example entry to change',
      );
    }
    first.value = 2;
    entries.push({ value: 3 });
    return this;
  }

  // THEN
  thenTheLevelHoldsTheInput(): this {
    expect(this.built()).toEqual(this.levelData());
    return this;
  }

  thenTheLevelKeepsTheOriginalSpec(): this {
    expect(this.built().spec).toEqual(LevelDataMother.aLevelData().spec);
    return this;
  }

  /** The level, its spec and every value inside are frozen. */
  thenTheLevelIsDeeplyFrozen(): this {
    const level = this.built();
    const example = level.spec.example;
    expect(Object.isFrozen(level)).toBe(true);
    expect(Object.isFrozen(level.spec)).toBe(true);
    expect(Object.isFrozen(example)).toBe(true);
    expect(Array.isArray(example) && Object.isFrozen(example[0])).toBe(true);
    return this;
  }

  thenItIsRefusedWith(errorType: ErrorType): this {
    expect(this.level).toBeNull();
    expect(this.error).toBeInstanceOf(errorType);
    return this;
  }

  /** The refusal starts with the path of the invalid field. */
  thenTheRefusalNames(fieldPath: string): this {
    const message = this.error instanceof Error ? this.error.message : '';
    expect(message.startsWith(`${fieldPath} `)).toBe(true);
    return this;
  }

  /** The decoded JSON, asked of the Mother once and kept. */
  private levelData(): LevelData {
    this.input ??=
      this.kind === 'aLevelData'
        ? LevelDataMother.aLevelData(this.overrides)
        : LevelDataMother[this.kind]();
    return this.input;
  }

  private built(): LevelDefinition {
    if (this.level === null)
      throw new Error(
        `LevelBuilderTestAPI: no level was built (${String(this.error)})`,
      );
    return this.level;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
