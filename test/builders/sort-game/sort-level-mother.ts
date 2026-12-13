import {
  type LevelData,
  LevelDataMother,
} from '../level-builder/level-data-mother';

/** The radius the level spec v1 fixes: a hexagon of 19 cells. */
export const LEVEL_RADIUS = 2;

/**
 * The example of `api-contracts.md` §6: a valid Sort v1 spec with one stack,
 * one blocked cell, 4 colours and 5 goals.
 */
export const THE_CONTRACT_EXAMPLE = {
  radius: 2,
  blocked: [{ q: 0, r: 0 }],
  initialStacks: [{ cell: { q: 1, r: -1 }, chips: [0, 0, 1] }],
  colors: 4,
  tray: { size: 1, minHeight: 2, maxHeight: 6, maxColorsPerStack: 2 },
  goals: 5,
};

/** A valid Sort v1 spec: two stacks, one blocked cell and 4 goals. */
export const A_SORT_SPEC = {
  radius: 2,
  blocked: [{ q: 0, r: 0 }],
  initialStacks: [
    { cell: { q: 0, r: -2 }, chips: [0, 0, 1] },
    { cell: { q: 0, r: 2 }, chips: [1, 1] },
  ],
  colors: 2,
  tray: { size: 1, minHeight: 2, maxHeight: 4, maxColorsPerStack: 2 },
  goals: 4,
};

/** The bundled levels, by order: all of them play `A_SORT_SPEC`. */
export type BundledOrder = 1 | 2 | 3;

/** The top-level fields of a Sort v1 spec (`api-contracts.md` §6). */
export type SortSpecField =
  'radius' | 'blocked' | 'initialStacks' | 'colors' | 'tray' | 'goals';

/**
 * The parts of a Sort level a test may change. A malformed value is the
 * condition of a validation test, so the spec fields accept any value.
 */
export interface SortLevelOverrides {
  readonly gameId?: unknown;
  readonly schemaVersion?: unknown;
  readonly spec?: Partial<Record<SortSpecField, unknown>>;
  /** Fields of the tray to replace; the others keep their value. */
  readonly tray?: Readonly<Record<string, unknown>>;
  /** Fields the Sort v1 spec does not have. */
  readonly extraSpecFields?: Readonly<Record<string, unknown>>;
  /** Spec fields the level leaves out. */
  readonly missingSpecFields?: readonly SortSpecField[];
}

interface BuildData extends SortLevelOverrides {
  readonly id: string;
  readonly order: number;
  readonly baseSpec: Readonly<Record<string, unknown>>;
}

/**
 * Object Mother (test data): a published Hexa Sort level as decoded JSON
 * (level spec v1, `api-contracts.md` §6), the input of `LevelBuilder`, the
 * validator and the factory. `aSortLevel` is the neutral actor: the
 * contract's example. `theBundledLevel` and `aDownloadedLevel` exist for the
 * factory tests, where the order and the id are the condition. `build` is
 * the only assembler; it accepts malformed values (they are a test's
 * condition) and refuses only an order a level cannot have. A new object on
 * every call.
 */
export class SortLevelMother {
  static aSortLevel(overrides: SortLevelOverrides = {}): LevelData {
    return SortLevelMother.build({
      id: 'sort-example',
      order: 1,
      baseSpec: THE_CONTRACT_EXAMPLE,
      ...overrides,
    });
  }

  /** One of the bundled levels, with the id `sort-0N`. */
  static theBundledLevel(
    order: BundledOrder,
    overrides: SortLevelOverrides = {},
  ): LevelData {
    return SortLevelMother.build({
      id: `sort-${String(order).padStart(2, '0')}`,
      order,
      baseSpec: A_SORT_SPEC,
      ...overrides,
    });
  }

  /** A level downloaded from the server: second in order, not bundled. */
  static aDownloadedLevel(): LevelData {
    return SortLevelMother.build({
      id: 'sort-server-02',
      order: 2,
      baseSpec: A_SORT_SPEC,
    });
  }

  /**
   * A level the server published at `order`, with the id `sort-server-NN`:
   * the order is the condition (a level after the bundled ones, or one that
   * takes the place of a bundled one).
   */
  static aLevelPublishedAt(
    order: number,
    overrides: SortLevelOverrides = {},
  ): LevelData {
    return SortLevelMother.build({
      id: `sort-server-${String(order).padStart(2, '0')}`,
      order,
      baseSpec: A_SORT_SPEC,
      ...overrides,
    });
  }

  private static build(data: BuildData): LevelData {
    if (!Number.isSafeInteger(data.order) || data.order < 1) {
      throw new Error('SortLevelMother: refused a level order below 1');
    }
    const base: Record<string, unknown> = structuredClone(data.baseSpec);
    const tray = isRecord(base.tray) ? base.tray : {};
    const spec: Record<string, unknown> = {
      ...base,
      tray: { ...tray, ...data.tray },
      ...data.spec,
      ...data.extraSpecFields,
    };
    for (const field of data.missingSpecFields ?? []) delete spec[field];
    return LevelDataMother.aLevelData({
      id: data.id,
      gameId: data.gameId ?? 'hexa-sort',
      order: data.order,
      schemaVersion: data.schemaVersion ?? 1,
      spec,
    });
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
