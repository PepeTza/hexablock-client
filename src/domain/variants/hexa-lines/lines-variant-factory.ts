import type {
  IVariantFactory,
  VariantStartContext,
} from '../../engine/game/variant-factory';
import type { PlayerProgress } from '../../progress/player-progress';
import type {
  FinishedGameSummary,
  IProgressModel,
} from '../../progress/progress-model';
import {
  createLinesGame,
  type LinesGameState,
  type LinesRejectionReason,
  type PlacePieceMove,
} from './lines-game';
import {
  loadLinesRuleConfig,
  type LinesRuleConfig,
} from './lines-rules-config';

/** Strategy: only replace a saved high score when the new score is greater. */
class LinesProgressModel implements IProgressModel {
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

/** Abstract Factory: creates the Lines session and its high-score model. */
export class LinesVariantFactory implements IVariantFactory<
  PlacePieceMove,
  LinesGameState,
  LinesRejectionReason
> {
  readonly gameId = 'hexa-lines';
  readonly usesSeed = true;
  readonly usesLevels = false;

  constructor(
    private readonly rules: LinesRuleConfig = loadLinesRuleConfig(),
  ) {}

  createEngine({ seed, listeners, onListenerError }: VariantStartContext) {
    if (seed === null) throw new RangeError('Hexa Lines requires a seed');
    return createLinesGame(seed, {
      boardRadius: this.rules.boardRadius,
      traySize: this.rules.traySize,
      cellPoints: this.rules.cellPoints,
      linePoints: this.rules.linePoints,
      streakBonus: this.rules.streakBonus,
      listeners,
      onListenerError,
    });
  }

  createProgressModel() {
    return new LinesProgressModel();
  }
}
