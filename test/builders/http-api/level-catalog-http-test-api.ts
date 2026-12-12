import { HttpLevelCatalogApi } from '@adapters/http/http-level-catalog-api';
import type { LevelDownload } from '@application/ports/level-catalog-api';
import type { GameId } from '@domain/progress/player-progress';

import { LevelDataMother } from '../level-builder/level-data-mother';
import { BASE_URL, HttpAdapterTestAPI } from './http-adapter-test-api';

/**
 * Testing API: `HttpLevelCatalogApi` (`GET /levels/{gameId}?after=`). The
 * levels the server sends are `LevelDataMother` levels of the given order.
 */
export class LevelCatalogHttpTestAPI extends HttpAdapterTestAPI<LevelDownload> {
  givenTheServerSendsTheLevel(order: number): this {
    this.server.answering(200, {
      levels: [LevelDataMother.aLevelData({ order })],
    });
    return this;
  }

  givenAnAnswerWithoutALevelList(): this {
    this.server.answering(200, { items: [] });
    return this;
  }

  whenTheLevelsAfterAreFetched(
    after: number,
    gameId: GameId = 'hexa-sort',
  ): Promise<this> {
    return this.call(() =>
      new HttpLevelCatalogApi(BASE_URL, this.server.request).fetchAfter(
        gameId,
        after,
      ),
    );
  }

  thenTheLevelIsDownloaded(order: number): this {
    expect(this.theResult()).toEqual({
      status: 'ok',
      levels: [LevelDataMother.aLevelData({ order })],
    });
    return this;
  }

  thenItIsUnavailable(): this {
    expect(this.theResult()).toEqual({ status: 'unavailable' });
    return this;
  }
}
