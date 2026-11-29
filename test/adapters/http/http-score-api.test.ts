import { HttpScoreApi } from '@adapters/http/http-score-api';
import { NOW } from '@test/builders/auth-test-builder';
import { aPendingScore } from '@test/builders/score-test-builder';

const BASE_URL = 'https://api.test/api/v1/';

function answer(status: number) {
  return () =>
    Promise.resolve(
      new Response(JSON.stringify({ message: 'server text' }), { status }),
    );
}

describe('HttpScoreApi', () => {
  it('should_send_the_contract_body_with_the_bearer_token', async () => {
    // Arrange
    const sent: { url: string; init?: RequestInit }[] = [];
    const api = new HttpScoreApi(BASE_URL, (url, init) => {
      sent.push({ url, init });
      return answer(201)();
    });

    // Act
    await api.submit(aPendingScore(), 'synthetic-token');

    // Assert
    const body = sent[0]?.init?.body;
    expect(sent[0]?.url).toBe('https://api.test/api/v1/scores');
    expect(sent[0]?.init).toMatchObject({
      method: 'POST',
      headers: { Authorization: 'Bearer synthetic-token' },
    });
    expect(typeof body === 'string' ? JSON.parse(body) : null).toEqual({
      sessionId: 'score-1',
      gameId: 'hexa-lines',
      levelId: null,
      score: 1200,
      seed: 7,
      moveCount: 30,
      durationMs: 90000,
      finishedAt: new Date(NOW).toISOString(),
    });
  });

  it.each([
    [201, 'accepted'],
    [200, 'accepted'],
    [422, 'implausible'],
    [400, 'invalid'],
    [401, 'retry-later'],
    [429, 'retry-later'],
    [500, 'retry-later'],
  ])(
    'should_map_status_to_result_when_the_server_answers_%i',
    async (status, expected) => {
      // Arrange
      const api = new HttpScoreApi(BASE_URL, answer(status));

      // Act
      const result = await api.submit(aPendingScore(), 'synthetic-token');

      // Assert
      expect(result).toBe(expected);
    },
  );

  it('should_return_retry_later_when_the_network_fails', async () => {
    // Arrange
    const api = new HttpScoreApi(BASE_URL, () =>
      Promise.reject(new TypeError('Network request failed')),
    );

    // Act
    const result = await api.submit(aPendingScore(), 'synthetic-token');

    // Assert
    expect(result).toBe('retry-later');
  });
});
