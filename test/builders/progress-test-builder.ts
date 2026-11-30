import {
  emptyProgress,
  type PlayerProgress,
} from '@domain/progress/player-progress';
import type { FinishedGameSummary } from '@domain/progress/progress-model';

/** Object Mother: Hexa Fit progress with two levels played. */
export function aFitProgress(
  overrides: Partial<PlayerProgress> = {},
): PlayerProgress {
  return {
    gameId: 'hexa-fit',
    highScore: 0,
    levels: {
      'fit-01': { completed: true, bestScore: 940, stars: 3 },
      'fit-03': { completed: false, bestScore: 0, stars: 0 },
    },
    ...overrides,
  };
}

/**
 * Object Mother: Hexa Sort progress, empty or with `sort-01` completed with
 * `bestScore`. Sort keeps `stars: 0` locally (it has no stars, RN-25).
 */
export function aSortProgress(
  completedWith: { bestScore: number } | null = null,
): PlayerProgress {
  return {
    ...emptyProgress('hexa-sort'),
    levels:
      completedWith === null
        ? {}
        : {
            'sort-01': {
              completed: true,
              bestScore: completedWith.bestScore,
              stars: 0,
            },
          },
  };
}

/** Object Mother: a won game of `sort-01` scoring 120. */
export function aSortWin(
  overrides: Partial<FinishedGameSummary> = {},
): FinishedGameSummary {
  return {
    gameId: 'hexa-sort',
    levelId: 'sort-01',
    reason: 'victory',
    score: 120,
    moveCount: 14,
    durationMs: 90_000,
    seed: 7,
    ...overrides,
  };
}
