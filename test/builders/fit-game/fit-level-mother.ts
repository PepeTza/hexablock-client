import {
  type LevelData,
  LevelDataMother,
} from '../level-builder/level-data-mother';

/** A valid Fit v1 spec: 3-cell connected figure solved by `p2-01` + `p1-01`. */
export const A_FIT_SPEC = {
  figure: [
    { q: 0, r: 0 },
    { q: -1, r: 1 },
    { q: 1, r: 0 },
  ],
  pieces: ['p2-01', 'p1-01'],
  starThresholds: { twoStars: 500, threeStars: 800 },
};

/** A second distinct Fit v1 spec: 4-cell figure solved by `p3-01` + `p1-01`. */
export const A_SECOND_FIT_SPEC = {
  figure: [
    { q: 0, r: 0 },
    { q: 1, r: -1 },
    { q: -1, r: 0 },
    { q: 1, r: 0 },
  ],
  pieces: ['p3-01', 'p1-01'],
  starThresholds: { twoStars: 600, threeStars: 900 },
};

/** A third distinct Fit v1 spec: 4-cell figure solved by `p3-03` + `p1-01`. */
export const A_THIRD_FIT_SPEC = {
  figure: [
    { q: 0, r: 0 },
    { q: -1, r: 1 },
    { q: 0, r: 1 },
    { q: 1, r: 0 },
  ],
  pieces: ['p3-03', 'p1-01'],
  starThresholds: { twoStars: 700, threeStars: 950 },
};

/** The bundled levels, by order: each has its own figure and pieces. */
export type BundledOrder = 1 | 2 | 3;

const BUNDLED_SPECS: Readonly<
  Record<BundledOrder, Readonly<Record<string, unknown>>>
> = {
  1: A_FIT_SPEC,
  2: A_SECOND_FIT_SPEC,
  3: A_THIRD_FIT_SPEC,
};

/**
 * The parts of a Fit level a test may change. A malformed value is the
 * condition of a validation test, so the spec fields accept any value.
 */
export interface FitLevelOverrides {
  readonly id?: string;
  readonly gameId?: unknown;
  readonly schemaVersion?: unknown;
  readonly figure?: unknown;
  readonly pieces?: unknown;
  readonly starThresholds?: unknown;
  /** Fields the Fit v1 spec does not have. */
  readonly extraSpecFields?: Readonly<Record<string, unknown>>;
}

interface BuildData extends FitLevelOverrides {
  readonly order: number;
  readonly spec: Readonly<Record<string, unknown>>;
}

/**
 * Object Mother (test data): a published Hexa Fit level as decoded JSON
 * (level spec v1, `api-contracts.md` §6), the input of `LevelBuilder`, the
 * validator and the factory. `aFitLevel` is the neutral actor: the first
 * bundled level, a pair and a single over three cells. `build` is the only
 * assembler; it accepts malformed values (they are a test's condition) and
 * refuses only an order a level cannot have. A new object on every call.
 */
export class FitLevelMother {
  static aFitLevel(overrides: FitLevelOverrides = {}): LevelData {
    return FitLevelMother.theBundledLevel(1, overrides);
  }

  /** One of the three bundled levels, with the id `fit-0N`. */
  static theBundledLevel(
    order: BundledOrder,
    overrides: FitLevelOverrides = {},
  ): LevelData {
    return FitLevelMother.build({
      order,
      spec: BUNDLED_SPECS[order],
      ...overrides,
    });
  }

  /** A level downloaded from the server: second in order, not bundled. */
  static aDownloadedLevel(overrides: FitLevelOverrides = {}): LevelData {
    return FitLevelMother.build({
      order: 2,
      id: 'fit-server-02',
      spec: A_SECOND_FIT_SPEC,
      ...overrides,
    });
  }

  private static build(data: BuildData): LevelData {
    if (!Number.isSafeInteger(data.order) || data.order < 1) {
      throw new Error('FitLevelMother: refused a level order below 1');
    }
    const spec: Record<string, unknown> = {
      ...structuredClone(data.spec),
      ...data.extraSpecFields,
    };
    if (data.figure !== undefined) spec.figure = data.figure;
    if (data.pieces !== undefined) spec.pieces = data.pieces;
    if (data.starThresholds !== undefined)
      spec.starThresholds = data.starThresholds;
    return LevelDataMother.aLevelData({
      id: data.id ?? `fit-${String(data.order).padStart(2, '0')}`,
      gameId: data.gameId ?? 'hexa-fit',
      order: data.order,
      schemaVersion: data.schemaVersion ?? 1,
      spec,
    });
  }
}
