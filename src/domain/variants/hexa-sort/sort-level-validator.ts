import type { LevelDefinition } from '../../content/level-definition';
import type {
  ILevelValidationError,
  ILevelValidator,
  LevelValidationResult,
} from '../../content/level-validator';
import type { BoardShape } from '../../engine/board/board-shape';
import type { ICoord } from '../../engine/geometry/coord';
import { isIntIn, isRecord } from '../../engine/guards/type-guards';
import { ColorStack } from './color-stack';
import { DEFAULT_SORT_RULES } from './sort-rules-config';
import {
  MAX_COLORS,
  MAX_HEIGHT,
  MIN_COLORS,
  type SortTrayConfig,
} from './sort-stack-source';

/** The fields of a Sort v1 spec, its tray and its initial stacks (§6). */
const SPEC_FIELDS = [
  'radius',
  'blocked',
  'initialStacks',
  'colors',
  'tray',
  'goals',
];
const TRAY_FIELDS = ['size', 'minHeight', 'maxHeight', 'maxColorsPerStack'];
const STACK_FIELDS = ['cell', 'chips'];

/**
 * The fixed values of the Sort level spec v1 (api-contracts §6): boards are
 * the hexagon of radius 2 (the statement's 19 cells) and the tray offers one
 * stack at a time (RN-20). Another value needs a new schema version.
 */
export const SORT_SPEC_V1 = {
  schemaVersion: 1,
  radius: 2,
  traySize: 1,
} as const;
/** Most goals a level may ask for (level spec v1). */
const MAX_GOALS = 99;

/** A Sort level read from its spec: the setup the game starts from. */
export interface SortLevelSpec<TCoord extends ICoord> {
  readonly radius: number;
  readonly blocked: readonly TCoord[];
  readonly initialStacks: ReadonlyArray<{
    readonly cell: TCoord;
    readonly chips: readonly number[];
  }>;
  readonly tray: SortTrayConfig;
  /** Goals needed to win (RN-24): the spec's `goals`. */
  readonly goalTarget: number;
}

type Invalid = Extract<LevelValidationResult, { readonly valid: false }>;

export type SortSpecReading<TCoord extends ICoord> =
  { readonly valid: true; readonly spec: SortLevelSpec<TCoord> } | Invalid;

/** One step of reading the spec: its value, or the first error found. */
type Read<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: ILevelValidationError };

const ok = <T>(value: T): Read<T> => ({ ok: true, value });

const fail = (field: string, message: string): Read<never> => ({
  ok: false,
  error: { field, message },
});

function hasExactly(
  value: Record<string, unknown>,
  fields: readonly string[],
): boolean {
  const keys = Object.keys(value);
  return (
    keys.length === fields.length && keys.every((key) => fields.includes(key))
  );
}

function readTray(value: unknown, colors: number): Read<SortTrayConfig> {
  if (!isRecord(value) || !hasExactly(value, TRAY_FIELDS)) {
    return fail('spec.tray', `Expected exactly ${TRAY_FIELDS.join(', ')}`);
  }
  const { size, minHeight, maxHeight, maxColorsPerStack } = value;
  if (size !== SORT_SPEC_V1.traySize) {
    return fail('spec.tray.size', `Expected ${SORT_SPEC_V1.traySize}`);
  }
  if (!isIntIn(minHeight, 1, MAX_HEIGHT)) {
    return fail(
      'spec.tray.minHeight',
      `Expected an integer from 1 to ${MAX_HEIGHT}`,
    );
  }
  if (!isIntIn(maxHeight, minHeight, MAX_HEIGHT)) {
    return fail(
      'spec.tray.maxHeight',
      `Expected an integer from minHeight to ${MAX_HEIGHT}`,
    );
  }
  if (!isIntIn(maxColorsPerStack, 1, colors)) {
    return fail(
      'spec.tray.maxColorsPerStack',
      'Expected an integer from 1 to colors',
    );
  }
  return ok({ colors, minHeight, maxHeight, maxColorsPerStack });
}

/**
 * Validates a Hexa Sort level of spec v1 (api-contracts §6, RN-25, D-16) and
 * reads it into the setup the game starts from. It checks what the server
 * checks, so a level that passes here is accepted when it is published.
 * Generic over the cell, like the Fit validator: the coordinate reader, the
 * board and its neighbours come from outside, so another cell shape reuses
 * it (OCP).
 */
export class SortLevelValidator<
  TCoord extends ICoord,
> implements ILevelValidator {
  constructor(
    private readonly readCell: (value: unknown) => TCoord | null,
    private readonly boardOf: (radius: number) => BoardShape<TCoord>,
    private readonly neighbours: (cell: TCoord) => readonly TCoord[],
    private readonly clearAt = DEFAULT_SORT_RULES.clearAt,
  ) {}

  validate(level: LevelDefinition): LevelValidationResult {
    if (level.gameId !== 'hexa-sort') {
      return invalid('gameId', 'Expected hexa-sort');
    }
    if (level.schemaVersion !== SORT_SPEC_V1.schemaVersion) {
      return invalid(
        'schemaVersion',
        `Expected version ${SORT_SPEC_V1.schemaVersion}`,
      );
    }
    const reading = this.readSpec(level.spec);
    return reading.valid ? { valid: true } : reading;
  }

  /** Reads a v1 spec into the game's setup, or says what is wrong with it. */
  readSpec(spec: unknown): SortSpecReading<TCoord> {
    const read = this.read(spec);
    return read.ok
      ? { valid: true, spec: read.value }
      : invalid(read.error.field, read.error.message);
  }

  private read(spec: unknown): Read<SortLevelSpec<TCoord>> {
    if (!isRecord(spec) || !hasExactly(spec, SPEC_FIELDS)) {
      return fail('spec', `Expected exactly ${SPEC_FIELDS.join(', ')}`);
    }
    if (spec.radius !== SORT_SPEC_V1.radius) {
      return fail('spec.radius', `Expected ${SORT_SPEC_V1.radius}`);
    }
    const { colors, goals } = spec;
    if (!isIntIn(colors, MIN_COLORS, MAX_COLORS)) {
      return fail(
        'spec.colors',
        `Expected an integer from ${MIN_COLORS} to ${MAX_COLORS}`,
      );
    }

    const board = this.boardOf(SORT_SPEC_V1.radius);
    // Keys of the cells already used, so no cell appears twice in or across
    // the two lists.
    const used = new Set<string>();
    const blocked = readList(spec.blocked, 'spec.blocked', (value, field) =>
      this.claimCell(value, field, board, used),
    );
    if (!blocked.ok) return blocked;
    const initialStacks = readList(
      spec.initialStacks,
      'spec.initialStacks',
      (value, field) => this.readStack(value, field, board, used, colors),
    );
    if (!initialStacks.ok) return initialStacks;

    const stable = this.checkInitialStability(initialStacks.value);
    if (!stable.ok) return stable;

    const tray = readTray(spec.tray, colors);
    if (!tray.ok) return tray;
    if (!isIntIn(goals, 1, MAX_GOALS)) {
      return fail('spec.goals', `Expected an integer from 1 to ${MAX_GOALS}`);
    }
    if (used.size === board.size) {
      return fail('spec', 'Expected at least one free cell to place a stack');
    }
    return ok({
      radius: SORT_SPEC_V1.radius,
      blocked: blocked.value,
      initialStacks: initialStacks.value,
      tray: tray.value,
      goalTarget: goals,
    });
  }

  /**
   * An initial board must already be settled: no stack starts with a top run
   * at or above the clearing threshold, and no two neighbouring occupied cells
   * share the same top colour (blocked and empty cells hold no stack).
   */
  private checkInitialStability(
    stacks: ReadonlyArray<{
      readonly cell: TCoord;
      readonly chips: readonly number[];
    }>,
  ): Read<void> {
    const tops = new Map<string, number>();
    for (const [index, entry] of stacks.entries()) {
      const stack = ColorStack.of(entry.chips);
      const field = `spec.initialStacks[${index}]`;
      if (stack.topRun() >= this.clearAt) {
        return fail(field, 'Top run already reaches the clearing threshold');
      }
      if (
        this.neighbours(entry.cell).some(
          (cell) => tops.get(cell.key()) === stack.top(),
        )
      ) {
        return fail(field, 'Neighbour has the same top colour');
      }
      tops.set(entry.cell.key(), stack.top());
    }
    return ok(undefined);
  }

  /** Reads a cell that must be on the board and not used yet. */
  private claimCell(
    value: unknown,
    field: string,
    board: BoardShape<TCoord>,
    used: Set<string>,
  ): Read<TCoord> {
    const cell = this.readCell(value);
    if (cell === null) return fail(field, 'Expected a { q, r } coordinate');
    if (!board.contains(cell)) return fail(field, 'Cell is outside the board');
    if (used.has(cell.key())) return fail(field, 'Cell appears twice');
    used.add(cell.key());
    return ok(cell);
  }

  private readStack(
    value: unknown,
    field: string,
    board: BoardShape<TCoord>,
    used: Set<string>,
    colors: number,
  ): Read<{ readonly cell: TCoord; readonly chips: readonly number[] }> {
    if (!isRecord(value) || !hasExactly(value, STACK_FIELDS)) {
      return fail(field, `Expected exactly ${STACK_FIELDS.join(', ')}`);
    }
    const cell = this.claimCell(value.cell, `${field}.cell`, board, used);
    if (!cell.ok) return cell;
    const chips = readList(value.chips, `${field}.chips`, (chip, chipField) =>
      isIntIn(chip, 0, colors - 1)
        ? ok(chip)
        : fail(chipField, `Expected a color from 0 to ${colors - 1}`),
    );
    if (!chips.ok) return chips;
    if (chips.value.length < 1 || chips.value.length > MAX_HEIGHT) {
      return fail(`${field}.chips`, `Expected 1 to ${MAX_HEIGHT} chips`);
    }
    return ok({ cell: cell.value, chips: chips.value });
  }
}

function invalid(field: string, message: string): Invalid {
  return { valid: false, errors: [{ field, message }] };
}

function readList<T>(
  value: unknown,
  field: string,
  readItem: (item: unknown, itemField: string) => Read<T>,
): Read<readonly T[]> {
  if (!Array.isArray(value)) return fail(field, 'Expected an array');
  const list: readonly unknown[] = value;
  const items: T[] = [];
  for (const [index, item] of list.entries()) {
    const read = readItem(item, `${field}[${index}]`);
    if (!read.ok) return read;
    items.push(read.value);
  }
  return ok(items);
}
