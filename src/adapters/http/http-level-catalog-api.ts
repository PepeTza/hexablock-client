import type {
  ILevelCatalogApi,
  LevelDownload,
} from '@application/ports/level-catalog-api';
import { isRecord } from '@domain/engine/guards/type-guards';
import type { GameId } from '@domain/progress/player-progress';

import type { HttpClient } from './http-client';

/**
 * Adapter for the API's public `GET /levels/{gameId}?after={order}`
 * (`api-contracts.md` §6, CU-15). It only checks the envelope
 * (`{ levels: [...] }`); each level is built and validated by the use case
 * with the game's own code (D-16). Any failure, a timeout or an answer that
 * cannot be read is `unavailable`, and the phone keeps what it has (A1).
 */
export class HttpLevelCatalogApi implements ILevelCatalogApi {
  constructor(private readonly client: HttpClient) {}

  async fetchAfter(gameId: GameId, after: number): Promise<LevelDownload> {
    const answer = await this.client.send({
      method: 'GET',
      path:
        '/levels/' +
        encodeURIComponent(gameId) +
        '?after=' +
        encodeURIComponent(String(after)),
    });
    if (answer.kind === 'unreachable' || !answer.ok)
      return { status: 'unavailable' };
    if (!isRecord(answer.body) || !Array.isArray(answer.body.levels))
      return { status: 'unavailable' };
    const levels: readonly unknown[] = answer.body.levels;
    return { status: 'ok', levels };
  }
}
