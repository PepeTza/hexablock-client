import type {
  BoardConfigDownload,
  IBoardConfigApi,
} from '@application/ports/board-config-api';
import { isBoardRadius } from '@domain/content/board-config';
import { isRecord } from '@domain/engine/guards/type-guards';
import type { GameId } from '@domain/progress/player-progress';

import type { HttpClient } from './http-client';

function readRadius(gameId: GameId, data: unknown): number | null {
  if (!isRecord(data) || data.gameId !== gameId || !isRecord(data.config))
    return null;
  const { radius } = data.config;
  return isBoardRadius(radius) ? radius : null;
}

/**
 * Adapter for the public `GET /board-config/{gameId}` (api-contracts §8,
 * #348). The content refresh downloads a game's board radius and stores it
 * on the phone. Unavailable data (an error status, no network, a radius
 * outside the contract, another game) is never an error: the caller keeps
 * what it has.
 */
export class HttpBoardConfigReader implements IBoardConfigApi {
  constructor(private readonly client: HttpClient) {}

  async fetch(gameId: GameId): Promise<BoardConfigDownload> {
    const answer = await this.client.send({
      method: 'GET',
      path: '/board-config/' + encodeURIComponent(gameId),
    });
    if (answer.kind === 'unreachable' || !answer.ok)
      return { status: 'unavailable' };
    const radius = readRadius(gameId, answer.body);
    return radius === null
      ? { status: 'unavailable' }
      : { status: 'ok', radius };
  }
}
