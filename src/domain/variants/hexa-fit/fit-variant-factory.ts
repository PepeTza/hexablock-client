import type { LevelDefinition } from '../../content/level-definition';
import type {
  IVariantFactory,
  VariantStartContext,
} from '../../engine/game/variant-factory';
import type { HexCoord } from '../../engine/hex/hex-coord';
import { startFitGame, type FitGameOptions } from './fit-game';
import type { FitLevelSpec } from './fit-level-validator';
import { type FitLevelRewards, FitProgressModel } from './fit-progress-model';
import type { FitMove, FitRejectionReason } from './fit-rules';
import type { FitState } from './fit-state';
import { createHexFitLevelValidator } from './hex-fit-level-validator';

interface FitLevelEntry {
  readonly order: number;
  readonly twoStars: number;
  readonly threeStars: number;
}

function specOf(level: unknown): unknown {
  return typeof level === 'object' && level !== null && 'spec' in level
    ? level.spec
    : undefined;
}

function idOf(level: unknown): string {
  return typeof level === 'object' &&
    level !== null &&
    'id' in level &&
    typeof level.id === 'string'
    ? level.id
    : 'without an id';
}

function orderOf(level: unknown): number | null {
  return typeof level === 'object' &&
    level !== null &&
    'order' in level &&
    typeof level.order === 'number' &&
    Number.isSafeInteger(level.order) &&
    level.order >= 1
    ? level.order
    : null;
}

/**
 * Abstract Factory: creates a Hexa Fit session from the chosen level's spec
 * (level spec v1, api-contracts §6) and the progress model that scores stars
 * and unlocks the next level in order (RN-18, RN-19). Both bundled and
 * downloaded levels record their thresholds here when read, so downloaded
 * levels also compute their real star rewards on completion.
 */
export class FitVariantFactory implements IVariantFactory<
  FitMove<HexCoord>,
  FitState<HexCoord>,
  FitRejectionReason
> {
  readonly gameId = 'hexa-fit';
  readonly usesSeed = false;
  readonly usesLevels = true;
  private readonly validator = createHexFitLevelValidator();
  private readonly knownLevels = new Map<string, FitLevelEntry>();

  /**
   * @param levels the levels bundled with the app; validates each spec at
   * construction and indexes its order and star thresholds.
   */
  constructor(levels: readonly LevelDefinition[]) {
    for (const level of levels) {
      this.readLevel(level);
    }
  }

  /**
   * Reads and validates a Fit level spec, recording its order and star
   * thresholds so `createProgressModel()` can reward both bundled and
   * downloaded levels.
   */
  readLevel(level: unknown): FitLevelSpec<HexCoord> {
    const reading = this.validator.readSpec(specOf(level));
    if (!reading.valid) {
      const problems = reading.errors
        .map(({ field, message }) => `${field}: ${message}`)
        .join('; ');
      throw new RangeError(
        `Hexa Fit level ${idOf(level)} is invalid: ${problems}`,
      );
    }
    const order = orderOf(level);
    if (
      typeof level === 'object' &&
      level !== null &&
      'id' in level &&
      typeof level.id === 'string' &&
      order !== null &&
      !this.knownLevels.has(level.id)
    ) {
      this.knownLevels.set(level.id, {
        order,
        twoStars: reading.spec.starThresholds.twoStars,
        threeStars: reading.spec.starThresholds.threeStars,
      });
    }
    return reading.spec;
  }

  createEngine({ level, listeners, onListenerError }: VariantStartContext) {
    return this.createEngineFor(this.readLevel(level), {
      listeners,
      onListenerError,
    });
  }

  /** Starts a setup already read with `readLevel`, so it is read only once. */
  createEngineFor(spec: FitLevelSpec<HexCoord>, options?: FitGameOptions) {
    return startFitGame(spec.figure, spec.pieces, options);
  }

  createProgressModel() {
    return new FitProgressModel((levelId) => this.rewardsFor(levelId));
  }

  private rewardsFor(levelId: string): FitLevelRewards | undefined {
    const current = this.knownLevels.get(levelId);
    if (current === undefined) return undefined;
    const nextOrder = current.order + 1;
    let nextLevelId: string | null = null;
    for (const [id, entry] of this.knownLevels) {
      if (entry.order === nextOrder) {
        nextLevelId = id;
      }
    }
    return {
      twoStars: current.twoStars,
      threeStars: current.threeStars,
      nextLevelId,
    };
  }
}
