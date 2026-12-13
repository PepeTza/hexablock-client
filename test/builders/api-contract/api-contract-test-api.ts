import path from 'node:path';

import { HttpAuthService } from '@adapters/http/http-auth-service';
import { HttpClient } from '@adapters/http/http-client';
import { HttpLevelCatalogApi } from '@adapters/http/http-level-catalog-api';
import { HttpProgressApi } from '@adapters/http/http-progress-api';
import { HttpScoreApi } from '@adapters/http/http-score-api';
import { MatchersV3, PactV3, type V3MockServer } from '@pact-foundation/pact';

import { ApiContractMother } from './api-contract-mother';

const { like, eachLike, integer, regex, datetime, uuid } = MatchersV3;

const API = '/api/v1';
const ISO_INSTANT = "yyyy-MM-dd'T'HH:mm:ss.SSSX";
const JSON_BODY = { 'Content-Type': 'application/json' };
const BEARER = regex(
  /^Bearer .+$/,
  `Bearer ${ApiContractMother.anExampleToken()}`,
);
const AN_INSTANT = datetime(ISO_INSTANT, ApiContractMother.anExampleInstant());

/**
 * One mock server for the whole run, so it lives here and not in an instance
 * (one per instance would write five contract files over each other): every interaction lands in
 * the same contract file, `pacts/hexablock-client-hexablock-api.json`, which
 * the backend verifies (decision 13).
 */
const provider = new PactV3({
  consumer: 'hexablock-client',
  provider: 'hexablock-api',
  dir: path.resolve(__dirname, '../../../pacts'),
});

/**
 * Builder (Testing API, Clean Architecture Ch. 28 & Khorikov Ch. 3): one
 * interaction of the consumer-driven contract (D-05), told in the game's
 * language. A `given…` names the provider state; a `when…` records what the
 * app sends and what it needs back, then runs the real HTTP adapter against
 * Pact's mock server; a `then…` checks what the adapter returned. Matchers
 * pin the shape of each answer, not its data.
 */
export class ApiContractTestAPI {
  /** The provider state the next interaction needs; set by a `given…`. */
  private state: string | null = null;
  /**
   * What the adapter returned. `unknown` on purpose: the five interactions
   * return five different types, and only the matching `then…` reads it.
   */
  private outcome: { readonly value: unknown } | null = null;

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
    const player = ApiContractMother.aRegisteredPlayer();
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
          accessToken: like(ApiContractMother.anExampleToken()),
          expiresAt: datetime(ISO_INSTANT, ApiContractMother.anExpiry()),
          user: {
            id: uuid(ApiContractMother.anExampleUserId()),
            username: like(player.username),
            role: regex(/^(player|admin)$/, 'player'),
          },
        },
      });
    return this.run((client) => new HttpAuthService(client).login(player));
  }

  async whenTheAppRenewsTheSession(): Promise<this> {
    const player = ApiContractMother.aRegisteredPlayer();
    this.interaction()
      .uponReceiving('a session renewal with a valid token')
      .withRequest({
        method: 'POST',
        path: `${API}/auth/refresh`,
        headers: { Authorization: BEARER },
      })
      .willRespondWith({
        status: 200,
        headers: JSON_BODY,
        body: {
          accessToken: like(ApiContractMother.anExampleToken()),
          expiresAt: datetime(ISO_INSTANT, ApiContractMother.anExpiry()),
          user: {
            id: uuid(ApiContractMother.anExampleUserId()),
            username: like(player.username),
            role: regex(/^(player|admin)$/, 'player'),
          },
        },
      });
    return this.run((client) =>
      new HttpAuthService(client).renew(ApiContractMother.anExampleToken()),
    );
  }

  async whenTheAppPushesLinesProgress(): Promise<this> {
    const progress = ApiContractMother.aLinesProgress();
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
    return this.run((client) =>
      new HttpProgressApi(client).push(
        progress,
        ApiContractMother.anExampleToken(),
      ),
    );
  }

  async whenTheAppPullsProgress(): Promise<this> {
    const progress = ApiContractMother.aLinesProgress();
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
    return this.run((client) =>
      new HttpProgressApi(client).pull(ApiContractMother.anExampleToken()),
    );
  }

  async whenTheAppSubmitsAPlausibleScore(): Promise<this> {
    const score = ApiContractMother.aPlausibleLinesScore();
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
    return this.run((client) =>
      new HttpScoreApi(client).submit(
        score,
        ApiContractMother.anExampleToken(),
      ),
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
            id: uuid(ApiContractMother.aLevelId()),
            gameId: 'hexa-sort',
            order: integer(1),
            schemaVersion: 1,
            spec: like(ApiContractMother.aSortSpecExample()),
            publishedAt: AN_INSTANT,
          }),
        },
      });
    return this.run((client) =>
      new HttpLevelCatalogApi(client).fetchAfter('hexa-sort', 0),
    );
  }

  thenItGetsASession(): this {
    expect(this.theOutcome()).toMatchObject({
      status: 'authenticated',
      session: {
        accessToken: ApiContractMother.anExampleToken(),
        username: ApiContractMother.aRegisteredPlayer().username,
      },
    });
    return this;
  }

  thenItGetsARenewedSession(): this {
    expect(this.theOutcome()).toMatchObject({
      status: 'renewed',
      session: {
        accessToken: ApiContractMother.anExampleToken(),
        username: ApiContractMother.aRegisteredPlayer().username,
      },
    });
    return this;
  }

  thenTheServerMergesIt(): this {
    expect(this.theOutcome()).toEqual({
      status: 'merged',
      progress: ApiContractMother.aLinesProgress(),
    });
    return this;
  }

  thenItGetsTheLinesProgress(): this {
    expect(this.theOutcome()).toEqual({
      status: 'ok',
      progress: [ApiContractMother.aLinesProgress()],
    });
    return this;
  }

  thenTheScoreIsAccepted(): this {
    expect(this.theOutcome()).toBe('accepted');
    return this;
  }

  thenItGetsTheSortLevels(): this {
    expect(this.theOutcome()).toMatchObject({
      status: 'ok',
      levels: [{ gameId: 'hexa-sort', schemaVersion: 1 }],
    });
    return this;
  }

  private theOutcome(): unknown {
    if (this.outcome === null) {
      throw new Error('ApiContractTestAPI: call a when… before a then…');
    }
    return this.outcome.value;
  }

  /** Starts the interaction in the provider state a `given…` chose. */
  private interaction() {
    if (this.state === null) {
      throw new Error('ApiContractTestAPI: call a given… before a when…');
    }
    return provider.given(this.state);
  }

  /**
   * Runs the adapter call against the mock server, which fails the test if
   * the request differs from the recorded one, and keeps what it returned.
   */
  private async run(
    call: (client: HttpClient) => Promise<unknown>,
  ): Promise<this> {
    await provider.executeTest(async (server: V3MockServer) => {
      this.outcome = {
        value: await call(new HttpClient(server.url + API, 10_000)),
      };
    });
    return this;
  }
}

/** Starts one interaction of the API contract. */
export function anApiContract(): ApiContractTestAPI {
  return new ApiContractTestAPI();
}
