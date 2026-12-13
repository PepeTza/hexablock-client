import { HttpLevelCatalogApi } from '@adapters/http/http-level-catalog-api';
import type { LevelDownload } from '@application/ports/level-catalog-api';
import type { GameId } from '@domain/progress/player-progress';

import { LevelDataMother } from '../level-builder/level-data-mother';
import {
  type ContractAnswer,
  HttpAdapterTestAPI,
  httpClientFor,
} from './http-adapter-test-api';

/** A level of this order, or an answer without the level list. */
type CatalogAnswer = { readonly levelOfOrder: number } | 'no-level-list';

/**
 * Testing API: `HttpLevelCatalogApi` (`GET /levels/{gameId}?after=`). The
 * levels the server sends are `LevelDataMother` levels of the given order.
 */
export class LevelCatalogHttpTestAPI extends HttpAdapterTestAPI<
  LevelDownload,
  CatalogAnswer
> {
  constructor() {
    super({ kind: 'status', status: 200 });
  }

  givenTheServerSendsTheLevel(order: number): this {
    return this.givenTheServerSends({ levelOfOrder: order });
  }

  givenAnAnswerWithoutALevelList(): this {
    return this.givenTheServerSends('no-level-list');
  }

  whenTheLevelsAfterAreFetched(
    after: number,
    gameId: GameId = 'hexa-sort',
  ): Promise<this> {
    return this.call((request) =>
      new HttpLevelCatalogApi(httpClientFor(request)).fetchAfter(gameId, after),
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

  protected contractOf(answer: CatalogAnswer): ContractAnswer {
    if (answer === 'no-level-list') return { status: 200, body: { items: [] } };
    return {
      status: 200,
      body: {
        levels: [LevelDataMother.aLevelData({ order: answer.levelOfOrder })],
      },
    };
  }
}
