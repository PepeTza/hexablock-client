import { HttpLeaderboardApi } from '@adapters/http/http-leaderboard-api';

const BASE_URL = 'https://api.test/api/v1/';

function jsonResponse(body: unknown, status = 200) {
  return () =>
    Promise.resolve(
      new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
}

const VALID_BODY = {
  gameId: 'hexa-fit',
  levelId: null,
  entries: [
    {
      rank: 1,
      username: 'ana',
      score: 15230,
      achievedAt: '2026-11-09T14:10:00Z',
    },
  ],
  me: { rank: 17, score: 8120 },
  generatedAt: '2026-11-10T22:05:00Z',
};

describe('HttpLeaderboardApi', () => {
  it('should_request_the_global_table_when_no_level_is_chosen', async () => {
    // Arrange
    const sent: { url: string; init?: RequestInit }[] = [];
    const api = new HttpLeaderboardApi(BASE_URL, (url, init) => {
      sent.push({ url, init });
      return jsonResponse(VALID_BODY)();
    });

    // Act
    await api.fetch({ gameId: 'hexa-fit', levelId: null }, 'synthetic-token');

    // Assert
    expect(sent[0]?.url).toBe('https://api.test/api/v1/leaderboard/hexa-fit');
    expect(sent[0]?.init).toMatchObject({
      method: 'GET',
      headers: { Authorization: 'Bearer synthetic-token' },
    });
  });

  it('should_send_the_encoded_level_id_when_a_level_is_chosen', async () => {
    // Arrange
    const sent: string[] = [];
    const api = new HttpLeaderboardApi(BASE_URL, (url) => {
      sent.push(url);
      return jsonResponse({ ...VALID_BODY, levelId: 'fit/1' })();
    });

    // Act
    await api.fetch(
      { gameId: 'hexa-fit', levelId: 'fit/1' },
      'synthetic-token',
    );

    // Assert
    expect(sent[0]).toBe(
      'https://api.test/api/v1/leaderboard/hexa-fit?levelId=fit%2F1',
    );
  });

  it('should_translate_the_contract_body_when_the_server_answers_200', async () => {
    // Arrange
    const apiWithMe = new HttpLeaderboardApi(
      BASE_URL,
      jsonResponse(VALID_BODY),
    );
    const apiWithoutMe = new HttpLeaderboardApi(
      BASE_URL,
      jsonResponse({ ...VALID_BODY, me: null }),
    );

    // Act
    const withMe = await apiWithMe.fetch(
      { gameId: 'hexa-fit', levelId: null },
      'tok',
    );
    const withoutMe = await apiWithoutMe.fetch(
      { gameId: 'hexa-fit', levelId: null },
      'tok',
    );

    // Assert
    expect(withMe).toEqual({
      status: 'ok',
      table: {
        gameId: 'hexa-fit',
        levelId: null,
        entries: [
          {
            rank: 1,
            username: 'ana',
            score: 15230,
            achievedAt: Date.parse('2026-11-09T14:10:00Z'),
          },
        ],
        me: { rank: 17, score: 8120 },
        generatedAt: Date.parse('2026-11-10T22:05:00Z'),
      },
    });
    expect(withoutMe.status === 'ok' && withoutMe.table.me).toBeNull();
  });

  it('should_return_unavailable_when_the_body_cannot_be_read', async () => {
    // Arrange
    const api = new HttpLeaderboardApi(
      BASE_URL,
      jsonResponse({ ...VALID_BODY, generatedAt: 'not-a-date' }),
    );

    // Act
    const result = await api.fetch(
      { gameId: 'hexa-fit', levelId: null },
      'tok',
    );

    // Assert
    expect(result).toEqual({ status: 'unavailable' });
  });

  it('should_return_unauthorized_when_the_server_answers_401', async () => {
    // Arrange
    const api = new HttpLeaderboardApi(
      BASE_URL,
      jsonResponse({ message: 'expired' }, 401),
    );

    // Act
    const result = await api.fetch(
      { gameId: 'hexa-lines', levelId: null },
      'tok',
    );

    // Assert
    expect(result).toEqual({ status: 'unauthorized' });
  });

  it.each([400, 404])(
    'should_return_not_found_when_the_server_answers_%i',
    async (status) => {
      // Arrange
      const api = new HttpLeaderboardApi(
        BASE_URL,
        jsonResponse({ message: 'bad level' }, status),
      );

      // Act
      const result = await api.fetch(
        { gameId: 'hexa-lines', levelId: 'bad' },
        'tok',
      );

      // Assert
      expect(result).toEqual({ status: 'not-found' });
    },
  );

  it('should_return_unavailable_when_the_request_fails', async () => {
    // Arrange
    const api = new HttpLeaderboardApi(BASE_URL, () =>
      Promise.reject(new Error('network down')),
    );

    // Act
    const result = await api.fetch(
      { gameId: 'hexa-lines', levelId: null },
      'tok',
    );

    // Assert
    expect(result).toEqual({ status: 'unavailable' });
  });
});
