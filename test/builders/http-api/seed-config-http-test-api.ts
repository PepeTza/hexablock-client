import { HttpSeedConfigReader } from '@adapters/http/http-seed-config-reader';
import type { SeedConfigDownload } from '@application/ports/seed-config-api';
import type { SeedConfig } from '@domain/content/seed-config';
import type { GameId } from '@domain/progress/player-progress';

import { BASE_URL, HttpAdapterTestAPI } from './http-adapter-test-api';

/** A level's seed as a test writes it: a number is a fixed seed. */
export interface LevelSeed {
  readonly levelId: string;
  readonly seed: number | 'random';
}

/**
 * Testing API: `HttpSeedConfigReader` (`GET /seed-config/{gameId}`). `when`
 * looks up one game's or level's seed, or downloads every entry; `then`
 * checks the seed or the download.
 */
export class SeedConfigHttpTestAPI extends HttpAdapterTestAPI<
  SeedConfig | null | SeedConfigDownload
> {
  givenTheServerSendsAFixedSeed(gameId: GameId, value: number): this {
    this.server.answering(200, { gameId, config: { mode: 'fixed', value } });
    return this;
  }

  givenTheServerSendsTheLevelSeeds(
    gameId: string,
    ...levels: LevelSeed[]
  ): this {
    this.server.answering(200, {
      gameId,
      levels: levels.map(({ levelId, seed }) => ({
        levelId,
        config: configOf(seed),
      })),
    });
    return this;
  }

  whenTheSeedIsLookedUp(gameId: GameId, levelId?: string): Promise<this> {
    return this.call(() => this.adapter().findSeedConfig(gameId, levelId));
  }

  whenTheSeedsAreDownloaded(gameId: GameId): Promise<this> {
    return this.call(() => this.adapter().fetch(gameId));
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
      entries: levels.map(({ levelId, seed }) => ({
        levelId,
        config: configOf(seed),
      })),
    });
    return this;
  }

  thenItIsUnavailable(): this {
    expect(this.theResult()).toEqual({ status: 'unavailable' });
    return this;
  }

  private adapter(): HttpSeedConfigReader {
    return new HttpSeedConfigReader(BASE_URL, this.server.request);
  }
}

function configOf(seed: number | 'random'): SeedConfig {
  return seed === 'random'
    ? { mode: 'random' }
    : { mode: 'fixed', value: seed };
}
