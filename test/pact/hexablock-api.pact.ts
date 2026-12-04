import path from 'node:path';

import { HttpAuthService } from '@adapters/http/http-auth-service';
import { HttpLevelCatalogApi } from '@adapters/http/http-level-catalog-api';
import { HttpProgressApi } from '@adapters/http/http-progress-api';
import { HttpScoreApi } from '@adapters/http/http-score-api';
import { MatchersV3, PactV3 } from '@pact-foundation/pact';
import {
  aLinesProgress,
  aLinesScore,
  PACT_PLAYER,
  PACT_TOKEN,
  SORT_SPEC_EXAMPLE,
} from '@test/builders/api-contract-mother';

const { like, eachLike, integer, regex, datetime, uuid } = MatchersV3;

const ISO_INSTANT = "yyyy-MM-dd'T'HH:mm:ss.SSSX";
const BEARER = regex(/^Bearer .+$/, `Bearer ${PACT_TOKEN}`);
const JSON_BODY = { 'Content-Type': 'application/json' };

/**
 * Consumer-driven contract (D-05, decision 13): what the app needs from the
 * API, checked by running the real HTTP adapters against Pact's mock server.
 * Matchers pin the shape of each answer, not its data. The contract written
 * to `pacts/` is copied to the backend, which verifies it (backend #35).
 */
const provider = new PactV3({
  consumer: 'hexablock-client',
  provider: 'hexablock-api',
  dir: path.resolve(__dirname, '../../pacts'),
});

const API = '/api/v1';

describe('hexablock-api contract', () => {
  it('should_get_a_session_when_a_registered_player_logs_in', async () => {
    // Arrange
    provider
      .given('a player exists')
      .uponReceiving('a login with valid credentials')
      .withRequest({
        method: 'POST',
        path: `${API}/auth/login`,
        headers: JSON_BODY,
        body: PACT_PLAYER,
      })
      .willRespondWith({
        status: 200,
        headers: JSON_BODY,
        body: {
          accessToken: like(PACT_TOKEN),
          expiresAt: datetime(ISO_INSTANT, '2099-01-01T00:00:00.000Z'),
          user: {
            id: uuid('7f1c2a4e-8b3d-4f5a-9c7e-1d2b3a4c5e6f'),
            username: like(PACT_PLAYER.username),
            role: regex(/^(player|admin)$/, 'player'),
          },
        },
      });

    await provider.executeTest(async (server) => {
      // Act
      const result = await new HttpAuthService(server.url + API).login(
        PACT_PLAYER,
      );

      // Assert
      expect(result).toMatchObject({
        status: 'authenticated',
        session: { accessToken: PACT_TOKEN, username: PACT_PLAYER.username },
      });
    });
  });

  it('should_get_the_merged_progress_when_a_player_pushes_progress', async () => {
    // Arrange
    provider
      .given('a player exists')
      .uponReceiving('a push of Hexa Lines progress')
      .withRequest({
        method: 'PUT',
        path: `${API}/progress/hexa-lines`,
        headers: { ...JSON_BODY, Authorization: BEARER },
        body: { gameId: 'hexa-lines', bestScore: 900, levels: [] },
      })
      .willRespondWith({
        status: 200,
        headers: JSON_BODY,
        body: {
          gameId: 'hexa-lines',
          bestScore: integer(900),
          levels: [],
          updatedAt: datetime(ISO_INSTANT, '2026-12-04T10:00:00.000Z'),
        },
      });

    await provider.executeTest(async (server) => {
      // Act
      const result = await new HttpProgressApi(server.url + API).push(
        aLinesProgress(),
        PACT_TOKEN,
      );

      // Assert
      expect(result).toEqual({ status: 'merged', progress: aLinesProgress() });
    });
  });

  it('should_get_every_game_played_when_a_player_pulls_progress', async () => {
    // Arrange
    provider
      .given('a player has Hexa Lines progress')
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
            gameId: 'hexa-lines',
            bestScore: integer(900),
            levels: [],
            updatedAt: datetime(ISO_INSTANT, '2026-12-04T10:00:00.000Z'),
          }),
        },
      });

    await provider.executeTest(async (server) => {
      // Act
      const result = await new HttpProgressApi(server.url + API).pull(
        PACT_TOKEN,
      );

      // Assert
      expect(result).toEqual({ status: 'ok', progress: [aLinesProgress()] });
    });
  });

  it('should_accept_a_score_when_a_player_submits_a_plausible_game', async () => {
    // Arrange
    const score = aLinesScore();
    provider
      .given('a player exists who has not submitted this session')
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

    await provider.executeTest(async (server) => {
      // Act
      const result = await new HttpScoreApi(server.url + API).submit(
        score,
        PACT_TOKEN,
      );

      // Assert
      expect(result).toBe('accepted');
    });
  });

  it('should_download_the_published_levels_when_the_app_refreshes_content', async () => {
    // Arrange
    provider
      .given('a hexa-sort level is published')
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
            spec: like(SORT_SPEC_EXAMPLE),
            publishedAt: datetime(ISO_INSTANT, '2026-12-04T10:00:00.000Z'),
          }),
        },
      });

    await provider.executeTest(async (server) => {
      // Act
      const result = await new HttpLevelCatalogApi(server.url + API).fetchAfter(
        'hexa-sort',
        0,
      );

      // Assert
      expect(result).toMatchObject({
        status: 'ok',
        levels: [{ gameId: 'hexa-sort', schemaVersion: 1 }],
      });
    });
  });
});
