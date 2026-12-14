import type { GameOutcome } from '../engine/events/domain-event';
import type { GameId, PlayerProgress } from './player-progress';
import {
  quitReason,
  type FinishedGameSummary,
  type FinishReason,
  type IProgressModel,
  type ProgressEvaluation,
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
      firstCompletion: false,
      shouldSubmitScore: summary.score > 0,
    };
  }
}

/** What a high-score game needs to be summarized (CU-07). */
export interface HighScoreGame {
  readonly state: { readonly score: number; readonly moveCount: number };
  readonly outcome: GameOutcome | null;
  readonly pendingOutcome: GameOutcome | null;
  readonly seed: number | null;
}

/**
 * Domain policy (CU-07): the summary of a high-score game that ended, or
 * `null` if it is not over. These games have no levels.
 */
export function summarizeHighScoreGame(
  gameId: GameId,
  game: HighScoreGame,
  durationMs: number,
): FinishedGameSummary | null {
  if (game.outcome === null) return null;
  return highScoreSummary(gameId, game, game.outcome, durationMs);
}

/**
 * Domain policy (CU-06 A5): the summary of a high-score game quit from
 * pause. Its score counts either way (RN-12); `quitReason` keeps the end a
 * last move already reached.
 */
export function summarizeHighScoreQuit(
  gameId: GameId,
  game: HighScoreGame,
  durationMs: number,
): FinishedGameSummary {
  return highScoreSummary(gameId, game, quitReason(game), durationMs);
}

function highScoreSummary(
  gameId: GameId,
  { state, seed }: HighScoreGame,
  reason: FinishReason,
  durationMs: number,
): FinishedGameSummary {
  return {
    gameId,
    levelId: null,
    reason,
    score: state.score,
    moveCount: state.moveCount,
    durationMs,
    seed,
  };
}
