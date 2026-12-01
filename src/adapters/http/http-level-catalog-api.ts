import type {
  ILevelCatalogApi,
  LevelDownload,
} from '@application/ports/level-catalog-api';
import type { GameId } from '@domain/progress/player-progress';

/**
 * Adapter for the API's public `GET /levels/{gameId}?after={order}`
 * (`api-contracts.md` §6, CU-15). It only checks the envelope
 * (`{ levels: [...] }`); each level is built and validated by the use case
 * with the game's own code (D-16). Any failure, a timeout or an answer that
 * cannot be read is `unavailable`, and the phone keeps what it has (A1).
 */
export class HttpLevelCatalogApi implements ILevelCatalogApi {
  constructor(
    private readonly baseUrl: string,
    private readonly request: (
      url: string,
      init?: RequestInit,
    ) => Promise<Response> = (url, init) => fetch(url, init),
    private readonly timeoutMs = 10000,
  ) {}

  async fetchAfter(gameId: GameId, after: number): Promise<LevelDownload> {
    const controller = new AbortController();
    const deadline = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.request(
        this.baseUrl.replace(/\/$/, '') +
          '/levels/' +
          encodeURIComponent(gameId) +
          '?after=' +
          String(after),
        { method: 'GET', signal: controller.signal },
      );
      if (!response.ok) return { status: 'unavailable' };
      const body: unknown = await response.json().catch(() => null);
      if (
        typeof body !== 'object' ||
        body === null ||
        !('levels' in body) ||
        !Array.isArray(body.levels)
      )
        return { status: 'unavailable' };
      const levels: readonly unknown[] = body.levels;
      return { status: 'ok', levels };
    } catch {
      return { status: 'unavailable' };
    } finally {
      clearTimeout(deadline);
    }
  }
}
