import { HttpProgressApi } from '@adapters/http/http-progress-api';
import { aFitProgress } from '@test/builders/progress-test-builder';

/** A fake `fetch` that records each request and answers with `reply`. */
function aServer(reply: () => Response) {
  const requests: { url: string; init?: RequestInit }[] = [];
  const request = (url: string, init?: RequestInit) => {
    requests.push({ url, init });
    return Promise.resolve(reply());
  };
  return {
    requests,
    api: new HttpProgressApi('https://api.test/v1/', request),
  };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('HttpProgressApi', () => {
  it('should_send_the_contract_body_when_pushing_progress', async () => {
    // Arrange: one completed Sort level (0 = no stars) and one started level.
    const sort = aFitProgress({
      gameId: 'hexa-sort',
      levels: {
        'sort-01': { completed: true, bestScore: 300, stars: 0 },
        'sort-02': { completed: false, bestScore: 0, stars: 0 },
      },
    });
    const { api, requests } = aServer(() =>
      json({ gameId: 'hexa-sort', bestScore: 0, levels: [] }),
    );

    // Act
    await api.push(sort, 'token-1');

    // Assert
    expect(requests[0]?.url).toBe('https://api.test/v1/progress/hexa-sort');
    expect(requests[0]?.init?.method).toBe('PUT');
    const body = requests[0]?.init?.body;
    expect(typeof body === 'string' ? JSON.parse(body) : body).toEqual({
      gameId: 'hexa-sort',
      bestScore: 0,
      levels: [{ levelId: 'sort-01', bestScore: 300, stars: null }],
    });
  });

  it('should_turn_the_answer_into_domain_progress_when_the_server_merges', async () => {
    // Arrange
    const { api } = aServer(() =>
      json({
        gameId: 'hexa-sort',
        bestScore: 0,
        levels: [{ levelId: 'sort-01', bestScore: 450, stars: null }],
        updatedAt: '2026-11-29T10:00:00Z',
      }),
    );

    // Act
    const result = await api.push(
      aFitProgress({ gameId: 'hexa-sort', levels: {} }),
      'token-1',
    );

    // Assert
    expect(result).toEqual({
      status: 'merged',
      progress: {
        gameId: 'hexa-sort',
        highScore: 0,
        levels: { 'sort-01': { completed: true, bestScore: 450, stars: 0 } },
      },
    });
  });

  it('should_retry_later_when_the_answer_is_malformed', async () => {
    // Arrange
    const { api } = aServer(() => json({ gameId: 'hexa-fit', levels: 'none' }));

    // Act
    const result = await api.push(aFitProgress(), 'token-1');

    // Assert
    expect(result).toEqual({ status: 'retry-later' });
  });

  it('should_report_invalid_when_the_server_answers_400', async () => {
    // Arrange
    const { api } = aServer(() => json({ error: 'unknown level' }, 400));

    // Act
    const result = await api.push(aFitProgress(), 'token-1');

    // Assert
    expect(result).toEqual({ status: 'invalid' });
  });
});
