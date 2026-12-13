import type {
  BoardConfigDownload,
  IBoardConfigApi,
} from '@application/ports/board-config-api';
import { isBoardRadius } from '@domain/content/board-config';
import { isRecord } from '@domain/engine/guards/type-guards';
import type { GameId } from '@domain/progress/player-progress';

function readRadius(gameId: GameId, data: unknown): number | null {
  if (!isRecord(data) || data.gameId !== gameId || !isRecord(data.config))
    return null;
  const { radius } = data.config;
  return isBoardRadius(radius) ? radius : null;
}

/**
 * Adapter for the public `GET /board-config/{gameId}` (api-contracts §8,
 * #348). The content refresh downloads a game's board radius and stores it
 * on the phone. It follows `HttpSeedConfigReader`: a short deadline, and
 * unavailable data (an error status, no network, a radius outside the
 * contract, another game) is never an error: the caller keeps what it has.
 */
export class HttpBoardConfigReader implements IBoardConfigApi {
  constructor(
    private readonly baseUrl: string,
    private readonly request: (
      url: string,
      init?: RequestInit,
    ) => Promise<Response> = (url, init) => fetch(url, init),
    private readonly timeoutMs = 2000,
  ) {}

  async fetch(gameId: GameId): Promise<BoardConfigDownload> {
    const controller = new AbortController();
    let deadline: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeout = new Promise<null>((resolve) => {
        deadline = setTimeout(() => {
          resolve(null);
          controller.abort();
        }, this.timeoutMs);
      });
      const radius = await Promise.race([
        this.read(gameId, controller.signal),
        timeout,
      ]);
      return radius === null
        ? { status: 'unavailable' }
        : { status: 'ok', radius };
    } catch {
      return { status: 'unavailable' };
    } finally {
      clearTimeout(deadline);
    }
  }

  private async read(
    gameId: GameId,
    signal: AbortSignal,
  ): Promise<number | null> {
    const response = await this.request(
      this.baseUrl.replace(/\/$/, '') + '/board-config/' + gameId,
      { signal },
    );
    if (!response.ok) return null;
    const data: unknown = await response.json();
    return readRadius(gameId, data);
  }
}
