import { HttpSeedConfigReader } from '@adapters/http/http-seed-config-reader';
import type { SeedConfigDownload } from '@application/ports/seed-config-api';
import type { SeedConfig } from '@domain/content/seed-config';
import type { GameId } from '@domain/progress/player-progress';

import {
  BASE_URL,
  type ContractAnswer,
  HttpAdapterTestAPI,
  type Request,
} from './http-adapter-test-api';

/** A level's seed as a test writes it: a number is a fixed seed. */
export interface LevelSeed {
  readonly levelId: string;
  readonly seed: number | 'random';
}

type SeedAnswer =
  | { readonly gameId: string; readonly fixedSeed: number }
  | { readonly gameId: string; readonly levels: readonly LevelSeed[] };

/**
 * Testing API: `HttpSeedConfigReader` (`GET /seed-config/{gameId}`). `given`
 * records the configuration the server sends; `when` looks up one game's or
 * level's seed, or downloads every entry; `then` checks the seed or the
 * download.
 */
export class SeedConfigHttpTestAPI extends HttpAdapterTestAPI<
  SeedConfig | null | SeedConfigDownload,
  SeedAnswer
> {
  constructor() {
    super({ kind: 'status', status: 200 });
  }

  givenTheServerSendsAFixedSeed(gameId: GameId, value: number): this {
    return this.givenTheServerSends({ gameId, fixedSeed: value });
  }

  givenTheServerSendsTheLevelSeeds(
    gameId: string,
    ...levels: LevelSeed[]
  ): this {
    return this.givenTheServerSends({ gameId, levels });
  }

  whenTheSeedIsLookedUp(gameId: GameId, levelId?: string): Promise<this> {
    return this.call((request) =>
      this.adapter(request).findSeedConfig(gameId, levelId),
    );
  }

  whenTheSeedsAreDownloaded(gameId: GameId): Promise<this> {
    return this.call((request) => this.adapter(request).fetch(gameId));
  }

  thenTheSeedIs(seed: number | 'random'): this {
    expect(this.theResult()).toEqual(configOf(seed));
    return this;
  }

  thenThereIsNoSeed(): this {
    expect(this.theResult()).toBeNull();
    return this;
  }

  thenTheDownloadHolds(...levels: LevelSeed[]): this {
    expect(this.theResult()).toEqual({
      status: 'ok',
      entries: levels.map(entryOf),
    });
    return this;
  }

  thenItIsUnavailable(): this {
    expect(this.theResult()).toEqual({ status: 'unavailable' });
    return this;
  }

  protected contractOf(answer: SeedAnswer): ContractAnswer {
    if ('fixedSeed' in answer)
      return {
        status: 200,
        body: { gameId: answer.gameId, config: configOf(answer.fixedSeed) },
      };
    return {
      status: 200,
      body: { gameId: answer.gameId, levels: answer.levels.map(entryOf) },
    };
  }

  private adapter(request: Request): HttpSeedConfigReader {
    return new HttpSeedConfigReader(BASE_URL, request);
  }
}

function entryOf({ levelId, seed }: LevelSeed) {
  return { levelId, config: configOf(seed) };
}

function configOf(seed: number | 'random'): SeedConfig {
  return seed === 'random'
    ? { mode: 'random' }
    : { mode: 'fixed', value: seed };
}
