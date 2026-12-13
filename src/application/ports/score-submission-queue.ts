import type { FinishedGameSummary } from '@domain/progress/progress-model';

/**
 * Port (DIP): queues a finished game's score for the leaderboard (CU-07
 * step 4, CU-13), so finishing a game never waits on the network (RF-27).
 */
export interface IScoreSubmissionQueue {
  enqueue(summary: FinishedGameSummary, userId: string): Promise<void>;
}
