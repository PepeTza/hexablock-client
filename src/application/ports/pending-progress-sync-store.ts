import type { GameId } from '@domain/progress/player-progress';

/** One variant of one account waiting to be synced with the server (CU-12). */
export interface PendingProgressSync {
  readonly userId: string;
  readonly gameId: GameId;
}

/**
 * Port (DIP): the outbox of progress syncs. There is one entry per account and
 * variant: the sync sends the variant's whole saved progress, so queuing it
 * again while it waits changes nothing.
 */
export interface IPendingProgressSyncStore {
  add(entry: PendingProgressSync): Promise<void>;
  list(): Promise<readonly PendingProgressSync[]>;
  remove(entry: PendingProgressSync): Promise<void>;
}
