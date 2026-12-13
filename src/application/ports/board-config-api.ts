import type { GameId } from '@domain/progress/player-progress';

/** What the server answered for a game's board config (api-contracts §8). */
export type BoardConfigDownload =
  | { readonly status: 'ok'; readonly radius: number }
  | { readonly status: 'unavailable' };

/**
 * Port (DIP): the API's public `GET /board-config/{gameId}` (#348). Split
 * from `IBoardConfigStore` (ISP): starting a game reads the copy on the
 * phone, only the content refresh talks to the server.
 */
export interface IBoardConfigApi {
  fetch(gameId: GameId): Promise<BoardConfigDownload>;
}
