import type {
  GameResultInput,
  GameResultOutcome,
  GameResultViewModel,
} from './game-result-view-model';

import { MAX_STARS } from '@domain/progress/player-progress';

import type { ITextSource } from '../i18n/text-source';

/**
 * Presenter: translates `FinishGameOutput` and variant context into a
 * ready-to-render `GameResultViewModel` for the victory and defeat screen
 * without branching on `gameId` (RF-16, CU-07, RN-05, OCP).
 */
export class GameResultPresenter {
  constructor(private readonly texts: ITextSource) {}

  present(input: GameResultInput): GameResultViewModel {
    const { result, variantName } = input;
    const text = this.texts.messages().gameResult;
    const common = this.texts.messages().common;
    const isVictory = result.reason === 'victory';
    const outcome: GameResultOutcome = isVictory ? 'victory' : 'defeat';

    return {
      outcome,
      title: isVictory ? text.victory : text.defeat,
      variantName,
      scoreLabel: common.score(result.score),
      newRecordLabel: result.isNewRecord ? text.newRecord : null,
      starsLabel:
        result.stars !== null ? text.stars(result.stars, MAX_STARS) : null,
      seedLabel: result.seed !== null ? text.seed(result.seed) : null,
      warningLabel: result.saveFailed ? text.saveFailed : null,
      nextLevelId: isVictory
        ? (result.nextLevelId ?? result.unlockedLevelId)
        : null,
    };
  }
}
