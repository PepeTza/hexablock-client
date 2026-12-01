import type { GameId } from '@domain/progress/player-progress';

/**
 * What the server answered when asked for new levels. The levels come as
 * decoded JSON, not yet trusted: the use case builds and validates each one
 * (CU-15 step 3, D-16).
 */
export type LevelDownload =
  | { readonly status: 'ok'; readonly levels: readonly unknown[] }
  | { readonly status: 'unavailable' };

/**
 * Port (DIP): the API's public level list,
 * `GET /levels/{gameId}?after={order}` (`api-contracts.md` §6, CU-15).
 * No session is needed: guests receive levels too.
 */
export interface ILevelCatalogApi {
  /** The published levels with `order > after`, in order. */
  fetchAfter(gameId: GameId, after: number): Promise<LevelDownload>;
}
