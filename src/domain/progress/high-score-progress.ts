import type { PlayerProgress } from './player-progress';
import type {
  FinishedGameSummary,
  IProgressModel,
  ProgressEvaluation,
} from './progress-model';

/**
 * The record rule (RN-04, RN-12): a score is a new record only when it is
 * greater than the saved high score. The progress model and the presenters,
 * which announce the record during the game, share this one copy.
 */
export function beatsHighScore(score: number, highScore: number): boolean {
  return score > highScore;
}

/**
 * Strategy: the high-score progress model of RN-04, shared by Hexa Lines and
 * Hexa Merge. It only replaces a saved high score when the new score beats it.
 */
export class HighScoreProgress implements IProgressModel {
  evaluate(
    current: PlayerProgress,
    summary: FinishedGameSummary,
  ): ProgressEvaluation {
    const isNewRecord = beatsHighScore(summary.score, current.highScore);
    return {
      progress: isNewRecord ? { ...current, highScore: summary.score } : null,
      isNewRecord,
      stars: null,
      unlockedLevelId: null,
      shouldSubmitScore: summary.score > 0,
    };
  }
}
