import type {
  IVariantFactory,
  VariantStartContext,
} from '../../engine/game/variant-factory';
import { HighScoreProgress } from '../../progress/high-score-progress';
import { createLinesGame } from './lines-game';
import {
  loadLinesRuleConfig,
  type LinesRuleConfig,
} from './lines-rules-config';

/** The session `LinesVariantFactory` creates. */
export type LinesSession = ReturnType<typeof createLinesGame>;

/** Abstract Factory: creates the Lines session and its high-score model. */
export class LinesVariantFactory implements IVariantFactory<LinesSession> {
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
    return new HighScoreProgress();
  }
}
