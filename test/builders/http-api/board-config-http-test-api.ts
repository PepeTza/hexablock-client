import { HttpBoardConfigReader } from '@adapters/http/http-board-config-reader';
import type { BoardConfigDownload } from '@application/ports/board-config-api';
import type { GameId } from '@domain/progress/player-progress';

import {
  type ContractAnswer,
  HttpAdapterTestAPI,
  httpClientFor,
  type Request,
} from './http-adapter-test-api';

interface BoardAnswer {
  readonly gameId: string;
  readonly radius: unknown;
}

/**
 * Testing API: `HttpBoardConfigReader` (`GET /board-config/{gameId}`).
 * `given` records the board config the server sends; `when` downloads one
 * game's config; `then` checks the downloaded radius or that it is
 * unavailable.
 */
export class BoardConfigHttpTestAPI extends HttpAdapterTestAPI<
  BoardConfigDownload,
  BoardAnswer
> {
  constructor() {
    super({ kind: 'status', status: 200 });
  }

  givenTheServerSendsTheRadius(gameId: string, radius: unknown): this {
    return this.givenTheServerSends({ gameId, radius });
  }

  whenTheBoardConfigIsDownloaded(gameId: GameId): Promise<this> {
    return this.call((request) => this.adapter(request).fetch(gameId));
  }

  thenTheDownloadedRadiusIs(radius: number): this {
    expect(this.theResult()).toEqual({ status: 'ok', radius });
    return this;
  }

  thenItIsUnavailable(): this {
    expect(this.theResult()).toEqual({ status: 'unavailable' });
    return this;
  }

  protected contractOf(answer: BoardAnswer): ContractAnswer {
    return {
      status: 200,
      body: {
        gameId: answer.gameId,
        config: { radius: answer.radius },
        updatedAt: null,
      },
    };
  }

  private adapter(request: Request): HttpBoardConfigReader {
    return new HttpBoardConfigReader(httpClientFor(request));
  }
}
