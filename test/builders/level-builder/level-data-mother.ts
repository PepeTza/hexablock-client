/** The common fields of a published level (`api-contracts.md` §6). */
export type LevelField =
  'id' | 'gameId' | 'order' | 'schemaVersion' | 'publishedAt' | 'spec';

/** A level as decoded JSON: any field may hold any value. */
export type LevelData = Record<string, unknown>;

export type LevelDataOverrides = Partial<Record<LevelField, unknown>>;

const COMMON_FIELDS: readonly LevelField[] = [
  'id',
  'gameId',
  'order',
  'schemaVersion',
  'publishedAt',
  'spec',
];

/**
 * Object Mother (test data): a published level as decoded JSON, the input of
 * `LevelBuilder` (RN-37). `aLevelData` is the neutral actor: a Hexa Fit level
 * with one value in its spec. A malformed field is the condition of a test,
 * so `build` accepts any value; it refuses only a field the level does not
 * have (a typo in the test). A new object on every call, so a test may
 * mutate it.
 */
export class LevelDataMother {
  static aLevelData(overrides: LevelDataOverrides = {}): LevelData {
    return LevelDataMother.build(overrides);
  }

  /** A variant and schema version the builder has never seen. */
  static aLevelOfAnUnknownVariant(): LevelData {
    return LevelDataMother.build({
      gameId: 'hexa-quest',
      schemaVersion: 2,
      spec: { example: [null, true, 'text', 0] },
    });
  }

  /** A spec whose `loop` field points back to the spec itself. */
  static aLevelWithACyclicSpec(): LevelData {
    const spec: Record<string, unknown> = {};
    spec.loop = spec;
    return LevelDataMother.build({ spec });
  }

  private static build(overrides: LevelDataOverrides): LevelData {
    const unknown = Object.keys(overrides).filter(
      (field) => !COMMON_FIELDS.some((common) => common === field),
    );
    if (unknown.length > 0) {
      throw new Error(
        `LevelDataMother: refused fields a level does not have: ${unknown.join(', ')}`,
      );
    }
    return {
      id: 'level-1',
      gameId: 'hexa-fit',
      order: 1,
      schemaVersion: 1,
      publishedAt: '2026-11-23T12:00:00Z',
      spec: { example: [{ value: 1 }] },
      ...overrides,
    };
  }
}
