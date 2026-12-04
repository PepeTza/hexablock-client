import path from 'node:path';

import { HttpAuthService } from '@adapters/http/http-auth-service';
import { HttpLevelCatalogApi } from '@adapters/http/http-level-catalog-api';
import { HttpProgressApi } from '@adapters/http/http-progress-api';
import { HttpScoreApi } from '@adapters/http/http-score-api';
import { MatchersV3, PactV3, type V3MockServer } from '@pact-foundation/pact';

import { ApiContractMother } from './api-contract-mother';

const { like, eachLike, integer, regex, datetime, uuid } = MatchersV3;

const API = '/api/v1';
const ISO_INSTANT = "yyyy-MM-dd'T'HH:mm:ss.SSSX";
const JSON_BODY = { 'Content-Type': 'application/json' };
const BEARER = regex(/^Bearer .+$/, `Bearer ${ApiContractMother.token()}`);
const AN_INSTANT = datetime(ISO_INSTANT, '2026-12-04T10:00:00.000Z');

/**
 * One mock server for the whole suite: every interaction lands in
 * the same contract file, `pacts/hexablock-client-hexablock-api.json`, which
 * the backend verifies (decision 13).
 */
const provider = new PactV3({
  consumer: 'hexablock-client',
  provider: 'hexablock-api',
  dir: path.resolve(__dirname, '../../pacts'),
});

/**
 * Builder (Testing API, Clean Architecture Ch. 28 & Khorikov Ch. 3): one
 * interaction of the consumer-driven contract (D-05), told in the game's
 * language. A `given…` names the provider state; a `when…` records what the
 * app sends and what it needs back, then runs the real HTTP adapter against
 * Pact's mock server; a `then…` checks what the adapter returned. Matchers
 * pin the shape of each answer, not its data.
 */
export class ApiContractScenario {
  /** The provider state the next interaction needs; set by a `given…`. */
  private state: string | null = null;
  /**
   * What the adapter returned. `unknown` on purpose: the five interactions
   * return five different types, and only the matching `then…` reads it.
   */
  private outcome: unknown;

  givenARegisteredPlayer(): this {
    this.state = 'a player exists';
    return this;
  }

  givenAPlayerWithLinesProgress(): this {
    this.state = 'a player has Hexa Lines progress';
    return this;
  }

  givenAPlayerWhoHasNotSubmittedTheGame(): this {
    this.state = 'a player exists who has not submitted this session';
    return this;
  }

  givenAPublishedSortLevel(): this {
    this.state = 'a hexa-sort level is published';
    return this;
  }

  async whenTheAppLogsIn(): Promise<this> {
    const player = ApiContractMother.player();
    this.interaction()
      .uponReceiving('a login with valid credentials')
      .withRequest({
        method: 'POST',
        path: `${API}/auth/login`,
        headers: JSON_BODY,
        body: player,
      })
      .willRespondWith({
        status: 200,
        headers: JSON_BODY,
        body: {
          accessToken: like(ApiContractMother.token()),
          expiresAt: datetime(ISO_INSTANT, '2099-01-01T00:00:00.000Z'),
          user: {
            id: uuid('7f1c2a4e-8b3d-4f5a-9c7e-1d2b3a4c5e6f'),
            username: like(player.username),
            role: regex(/^(player|admin)$/, 'player'),
          },
        },
      });
    return this.run((url) => new HttpAuthService(url).login(player));
  }

  async whenTheAppPushesLinesProgress(): Promise<this> {
    const progress = ApiContractMother.linesProgress();
    this.interaction()
      .uponReceiving('a push of Hexa Lines progress')
      .withRequest({
        method: 'PUT',
        path: `${API}/progress/${progress.gameId}`,
        headers: { ...JSON_BODY, Authorization: BEARER },
        body: {
          gameId: progress.gameId,
          bestScore: progress.highScore,
          levels: [],
        },
      })
      .willRespondWith({
        status: 200,
        headers: JSON_BODY,
        body: {
          gameId: progress.gameId,
          bestScore: integer(progress.highScore),
          levels: [],
          updatedAt: AN_INSTANT,
        },
      });
    return this.run((url) =>
      new HttpProgressApi(url).push(progress, ApiContractMother.token()),
    );
  }

  async whenTheAppPullsProgress(): Promise<this> {
    const progress = ApiContractMother.linesProgress();
    this.interaction()
      .uponReceiving('a pull of all progress')
      .withRequest({
        method: 'GET',
        path: `${API}/progress`,
        headers: { Authorization: BEARER },
      })
      .willRespondWith({
        status: 200,
        headers: JSON_BODY,
        body: {
          progress: eachLike({
            gameId: progress.gameId,
            bestScore: integer(progress.highScore),
            levels: [],
            updatedAt: AN_INSTANT,
          }),
        },
      });
    return this.run((url) =>
      new HttpProgressApi(url).pull(ApiContractMother.token()),
    );
  }

  async whenTheAppSubmitsAPlausibleScore(): Promise<this> {
    const score = ApiContractMother.linesScore();
    this.interaction()
      .uponReceiving('a plausible Hexa Lines score')
      .withRequest({
        method: 'POST',
        path: `${API}/scores`,
        headers: { ...JSON_BODY, Authorization: BEARER },
        body: {
          sessionId: score.sessionId,
          gameId: score.gameId,
          levelId: null,
          score: score.score,
          seed: score.seed,
          moveCount: score.moveCount,
          durationMs: score.durationMs,
          finishedAt: new Date(score.finishedAt).toISOString(),
        },
      })
      // Only the status: the adapter never reads the body, so the contract
      // does not tie the API to it (consumer-driven: pin what is used).
      .willRespondWith({ status: 201 });
    return this.run((url) =>
      new HttpScoreApi(url).submit(score, ApiContractMother.token()),
    );
  }

  async whenTheAppRefreshesSortLevels(): Promise<this> {
    this.interaction()
      .uponReceiving('a request for the Hexa Sort levels after order 0')
      .withRequest({
        method: 'GET',
        path: `${API}/levels/hexa-sort`,
        query: { after: '0' },
      })
      .willRespondWith({
        status: 200,
        headers: JSON_BODY,
        body: {
          levels: eachLike({
            id: uuid('9c4e2a4e-8b3d-4f5a-9c7e-1d2b3a4c5e6f'),
            gameId: 'hexa-sort',
            order: integer(1),
            schemaVersion: 1,
            spec: like(ApiContractMother.sortSpecExample()),
            publishedAt: AN_INSTANT,
          }),
        },
      });
    return this.run((url) =>
      new HttpLevelCatalogApi(url).fetchAfter('hexa-sort', 0),
    );
  }

  thenItGetsASession(): void {
    expect(this.outcome).toMatchObject({
      status: 'authenticated',
      session: {
        accessToken: ApiContractMother.token(),
        username: ApiContractMother.player().username,
      },
    });
  }

  thenTheServerMergesIt(): void {
    expect(this.outcome).toEqual({
      status: 'merged',
      progress: ApiContractMother.linesProgress(),
    });
  }

  thenItGetsTheLinesProgress(): void {
    expect(this.outcome).toEqual({
      status: 'ok',
      progress: [ApiContractMother.linesProgress()],
    });
  }

  thenTheScoreIsAccepted(): void {
    expect(this.outcome).toBe('accepted');
  }

  thenItGetsTheSortLevels(): void {
    expect(this.outcome).toMatchObject({
      status: 'ok',
      levels: [{ gameId: 'hexa-sort', schemaVersion: 1 }],
    });
  }

  /** Starts the interaction in the provider state a `given…` chose. */
  private interaction() {
    if (this.state === null) {
      throw new Error('anApiContract(): call a given… before a when…');
    }
    return provider.given(this.state);
  }

  /**
   * Runs the adapter call against the mock server, which fails the test if
   * the request differs from the recorded one, and keeps what it returned.
   */
  private async run(call: (apiUrl: string) => Promise<unknown>): Promise<this> {
    await provider.executeTest(async (server: V3MockServer) => {
      this.outcome = await call(server.url + API);
    });
    return this;
  }
}

/** Starts one interaction of the API contract. */
export function anApiContract(): ApiContractScenario {
  return new ApiContractScenario();
}
