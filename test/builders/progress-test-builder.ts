import type { PlayerProgress } from '@domain/progress/player-progress';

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
