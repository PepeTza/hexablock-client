import type { GameId } from '@domain/progress/player-progress';

/**
 * Port (DIP): the last board radius downloaded for a game, kept on the
 * phone (#348), so a game started offline uses it. The content refresh
 * writes it; starting a Hexa Merge game reads it.
 */
export interface IBoardConfigStore {
  /** The cached radius of `gameId`, or `null` when none was downloaded. */
  read(gameId: GameId): Promise<number | null>;
  /** Caches `radius` for `gameId`; `true` when that changed the cache. */
  replace(gameId: GameId, radius: number): Promise<boolean>;
}
