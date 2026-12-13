import type { GameId } from '@domain/progress/player-progress';

/**
 * Port (DIP): queues the sync of one variant's progress with the server
 * (CU-07 step 4, CU-12). Split from the score queue (ISP); implemented by #74.
 */
export interface IProgressSyncQueue {
  enqueue(gameId: GameId, userId: string): Promise<void>;
}
