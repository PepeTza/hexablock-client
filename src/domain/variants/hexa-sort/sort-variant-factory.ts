import type {
  IVariantFactory,
  VariantStartContext,
} from '../../engine/game/variant-factory';
import type { HexCoord } from '../../engine/hex/hex-coord';
import { createHexSortGame } from './hex-sort-game';
import { createHexSortLevelValidator } from './hex-sort-level-validator';
import type { SortGameOptions } from './sort-game';
import type { SortLevelSpec, SortLevelValidator } from './sort-level-validator';
import { SortProgressModel } from './sort-progress-model';
import { loadSortRuleConfig, type SortRuleConfig } from './sort-rules-config';

/** The `spec` of the level handed to `createEngine`, if it has one. */
function specOf(level: unknown): unknown {
  return typeof level === 'object' && level !== null && 'spec' in level
    ? level.spec
    : undefined;
}

/** The id of the level handed to `createEngine`, for error messages. */
function idOf(level: unknown): string {
  return typeof level === 'object' &&
    level !== null &&
    'id' in level &&
    typeof level.id === 'string'
    ? level.id
    : 'without an id';
}

/** The session `SortVariantFactory` creates. */
export type SortSession = ReturnType<typeof createHexSortGame>;

/**
 * Abstract Factory: creates a Hexa Sort session from the chosen level's spec
 * (level spec v1, api-contracts §6) and the progress model that records
 * completion (RN-25). Bundled and downloaded levels start the
 * same way: the level arrives in `VariantStartContext.level`.
 */
export class SortVariantFactory implements IVariantFactory<SortSession> {
  readonly gameId = 'hexa-sort';
  readonly usesSeed = true;
  readonly usesLevels = true;
  readonly validator: SortLevelValidator<HexCoord>;

  constructor(private readonly rules: SortRuleConfig = loadSortRuleConfig()) {
    this.validator = createHexSortLevelValidator(rules.clearAt);
  }

  /**
   * The setup of a level, read with the game's validator. Levels are checked
   * before they are bundled or stored, so an invalid one is a bug: it throws.
   */
  readLevel(level: unknown): SortLevelSpec<HexCoord> {
    const reading = this.validator.readSpec(specOf(level));
    if (!reading.valid) {
      const problems = reading.errors
        .map(({ field, message }) => `${field}: ${message}`)
        .join('; ');
      throw new RangeError(
        `Hexa Sort level ${idOf(level)} is invalid: ${problems}`,
      );
    }
    return reading.spec;
  }

  createEngine({
    seed,
    level,
    listeners,
    onListenerError,
  }: VariantStartContext) {
    if (seed === null) throw new RangeError('Hexa Sort requires a seed');
    return this.createEngineFor(seed, this.readLevel(level), {
      listeners,
      onListenerError,
    });
  }

  /** Starts a setup already read with `readLevel`, so it is read only once. */
  createEngineFor(
    seed: number,
    spec: SortLevelSpec<HexCoord>,
    options?: SortGameOptions,
  ) {
    return createHexSortGame(seed, spec, {
      clearAt: this.rules.clearAt,
      chipPoints: this.rules.chipPoints,
      ...options,
    });
  }

  createProgressModel() {
    return new SortProgressModel();
  }
}
