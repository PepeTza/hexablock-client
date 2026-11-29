import { HttpAuthService } from '@adapters/http/http-auth-service';
import { NOW, VALID_CREDENTIALS } from '@test/builders/auth-test-builder';

const BASE_URL = 'https://api.test/api/v1/';

function answer(status: number, body: unknown = { message: 'server text' }) {
  return () => Promise.resolve(new Response(JSON.stringify(body), { status }));
}

describe('HttpAuthService', () => {
  it('should_return_the_session_when_the_server_accepts_the_login', async () => {
    // Arrange
    const request = jest.fn(
      answer(200, {
        accessToken: 'synthetic-token',
        expiresAt: '2027-02-08T22:05:00Z',
        user: { id: 'user-1', username: 'test_player', role: 'player' },
      }),
    );
    const auth = new HttpAuthService(BASE_URL, request, 10000, {
      now: () => NOW,
    });

    // Act
    const result = await auth.login(VALID_CREDENTIALS);

    // Assert
    expect(result).toEqual({
      status: 'authenticated',
      session: {
        userId: 'user-1',
        accessToken: 'synthetic-token',
        username: 'test_player',
        role: 'player',
        expiresAt: Date.parse('2027-02-08T22:05:00Z'),
      },
    });
    expect(request).toHaveBeenCalledWith(
      'https://api.test/api/v1/auth/login',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it.each([
    [400, 'invalid-input'],
    [401, 'invalid-credentials'],
    [409, 'username-taken'],
    [429, 'rate-limited'],
    [500, 'unavailable'],
  ])(
    'should_map_status_to_result_when_the_server_answers_%i',
    async (status, expected) => {
      // Arrange
      const auth = new HttpAuthService(BASE_URL, answer(status));

      // Act
      const result = await auth.register(VALID_CREDENTIALS);

      // Assert
      expect(result).toEqual({ status: expected });
    },
  );

  it('should_return_unavailable_when_login_gets_a_conflict', async () => {
    // Arrange
    const auth = new HttpAuthService(BASE_URL, answer(409));

    // Act
    const result = await auth.login(VALID_CREDENTIALS);

    // Assert
    expect(result).toEqual({ status: 'unavailable' });
  });

  it('should_return_unavailable_when_the_server_returns_an_expired_token', async () => {
    // Arrange
    const auth = new HttpAuthService(
      BASE_URL,
      answer(200, {
        accessToken: 'synthetic-token',
        expiresAt: new Date(NOW).toISOString(),
        user: { id: 'user-1', username: 'test_player', role: 'player' },
      }),
      10000,
      { now: () => NOW },
    );

    // Act
    const result = await auth.login(VALID_CREDENTIALS);

    // Assert
    expect(result).toEqual({ status: 'unavailable' });
  });

  it('should_return_unavailable_when_the_request_times_out', async () => {
    // Arrange: the fake server never answers; it only rejects once aborted.
    const auth = new HttpAuthService(
      BASE_URL,
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new Error('aborted')),
          );
        }),
      1,
    );

    // Act
    const result = await auth.login(VALID_CREDENTIALS);

    // Assert
    expect(result).toEqual({ status: 'unavailable' });
  });

  it('should_return_unavailable_when_the_network_fails', async () => {
    // Arrange
    const auth = new HttpAuthService(BASE_URL, () =>
      Promise.reject(new TypeError('Network request failed')),
    );

    // Act
    const result = await auth.login(VALID_CREDENTIALS);

    // Assert
    expect(result).toEqual({ status: 'unavailable' });
  });

  it('should_return_unavailable_when_the_response_is_malformed', async () => {
    // Arrange
    const auth = new HttpAuthService(
      BASE_URL,
      answer(201, { accessToken: 'synthetic-token', user: { id: 'user-1' } }),
    );

    // Act
    const result = await auth.register(VALID_CREDENTIALS);

    // Assert
    expect(result).toEqual({ status: 'unavailable' });
  });
});
