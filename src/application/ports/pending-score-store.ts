import type { GameId } from '@domain/progress/player-progress';

/**
 * A finished game's score waiting to be sent with `POST /scores` (CU-13).
 * `sessionId` is generated once, when queued, and reused on every retry, so
 * the server never counts it twice (CU-13 A4). `userId` is the account that
 * played it: it is sent only with that account's session.
 */
export interface PendingScore {
  readonly sessionId: string;
  readonly userId: string;
  readonly gameId: GameId;
  readonly levelId: string | null;
  readonly score: number;
  readonly seed: number | null;
  readonly moveCount: number;
  readonly durationMs: number;
  /** Epoch milliseconds when the game was queued as finished. */
  readonly finishedAt: number;
}

/**
 * Port (DIP): the outbox of scores not sent yet. The app keeps it in the local
 * SQLite database (D-06), so it survives closing the app.
 */
export interface IPendingScoreStore {
  /** A score whose `sessionId` is already queued is kept as it is. */
  add(score: PendingScore): Promise<void>;
  list(): Promise<readonly PendingScore[]>;
  remove(sessionId: string): Promise<void>;
}
