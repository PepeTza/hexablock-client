import type {
  IVariantFactory,
  VariantStartContext,
} from '../../engine/game/variant-factory';
import type { PlayerProgress } from '../../progress/player-progress';
import type {
  FinishedGameSummary,
  IProgressModel,
} from '../../progress/progress-model';
import { startMergeGame } from './merge-game';
import {
  loadMergeRuleConfig,
  type MergeRuleConfig,
} from './merge-rules-config';

/** Strategy: only replace a saved high score when the new score is greater. */
class MergeProgressModel implements IProgressModel {
  evaluate(current: PlayerProgress, summary: FinishedGameSummary) {
    const isNewRecord = summary.score > current.highScore;
    return {
      progress: isNewRecord ? { ...current, highScore: summary.score } : null,
      isNewRecord,
      stars: null,
      unlockedLevelId: null,
      shouldSubmitScore: summary.score > 0,
    };
  }
}

/** The session `MergeVariantFactory` creates. */
export type MergeSession = ReturnType<typeof startMergeGame>;

/** What a Hexa Merge game accepts at start: the board radius to play on. */
export interface MergeStartOptions {
  readonly boardRadius?: number;
}

/** Abstract Factory: creates the Hexa Merge session and its high-score model. */
export class MergeVariantFactory implements IVariantFactory<
  MergeSession,
  MergeStartOptions
> {
  readonly gameId = 'hexa-merge';
  readonly usesSeed = true;
  readonly usesLevels = false;

  constructor(
    private readonly rules: MergeRuleConfig = loadMergeRuleConfig(),
  ) {}

  createEngine({
    seed,
    options,
    listeners,
    onListenerError,
  }: VariantStartContext<MergeStartOptions>) {
    if (seed === null) throw new RangeError('Hexa Merge requires a seed');
    return startMergeGame(seed, {
      boardRadius: options?.boardRadius ?? this.rules.boardRadius,
      initialTileCount: this.rules.initialTileCount,
      spawnWeights: this.rules.spawnWeights,
      targetTile: this.rules.targetTile,
      undoAllowance: this.rules.undoAllowance,
      listeners,
      onListenerError,
    });
  }

  createProgressModel() {
    return new MergeProgressModel();
  }
}
