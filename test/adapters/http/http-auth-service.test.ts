import { AuthHttpTestAPI } from '@test/builders/http-api/auth-http-test-api';

describe('HttpAuthService', () => {
  let api: AuthHttpTestAPI;

  beforeEach(() => {
    api = new AuthHttpTestAPI();
  });

  it('should_return_the_session_when_the_server_accepts_the_login', async () => {
    // Given (CU-11)
    api.givenTheServerAcceptsTheAccount();

    // When
    await api.whenThePlayerLogsIn();

    // Then
    api
      .thenThePlayerSessionIsReturned()
      .thenTheRequestWas('POST', 'auth/login');
  });

  it.each([
    [400, 'invalid-input'],
    [401, 'invalid-credentials'],
    [409, 'username-taken'],
    [429, 'rate-limited'],
    [500, 'unavailable'],
  ] as const)(
    'should_map_status_to_result_when_the_server_answers_%i',
    async (status, expected) => {
      // Given
      api.givenTheServerAnswers(status);

      // When
      await api.whenThePlayerRegisters();

      // Then
      api.thenTheAnswerIs(expected);
    },
  );

  it('should_return_unavailable_when_login_gets_a_conflict', async () => {
    // Given
    api.givenTheServerAnswers(409);

    // When
    await api.whenThePlayerLogsIn();

    // Then
    api.thenTheAnswerIs('unavailable');
  });

  it('should_return_unavailable_when_the_server_returns_an_expired_token', async () => {
    // Given
    api.givenTheServerSendsAnExpiredToken();

    // When
    await api.whenThePlayerLogsIn();

    // Then
    api.thenTheAnswerIs('unavailable');
  });

  it('should_return_unavailable_when_the_request_times_out', async () => {
    // Given
    api.givenTheServerNeverAnswers();

    // When
    await api.whenThePlayerLogsIn();

    // Then
    api.thenTheAnswerIs('unavailable').thenTheRequestWasCancelled();
  });

  it('should_return_unavailable_when_the_network_fails', async () => {
    // Given
    api.givenTheNetworkFails();

    // When
    await api.whenThePlayerLogsIn();

    // Then
    api.thenTheAnswerIs('unavailable');
  });

  it('should_return_unavailable_when_the_role_is_unknown', async () => {
    // Given
    api.givenAnAccountWithAnUnknownRole();

    // When
    await api.whenThePlayerLogsIn();

    // Then
    api.thenTheAnswerIs('unavailable');
  });

  it('should_return_unavailable_when_the_response_is_malformed', async () => {
    // Given
    api.givenAnAnswerWithoutTheSessionFields();

    // When
    await api.whenThePlayerRegisters();

    // Then
    api.thenTheAnswerIs('unavailable');
  });

  describe('renewing the session', () => {
    it('should_post_refresh_with_bearer_token_and_no_body_when_renewing', async () => {
      // Given (CU-11, RNF-10)
      api.givenTheServerAcceptsTheAccount();

      // When
      await api.whenTheSessionIsRenewed();

      // Then
      api
        .thenTheRequestWas('POST', 'auth/refresh')
        .thenTheTokenWasSent()
        .thenTheRequestHadNoBody();
    });

    it('should_return_the_renewed_session_when_the_server_answers_200', async () => {
      // Given
      api.givenTheServerAcceptsTheAccount();

      // When
      await api.whenTheSessionIsRenewed();

      // Then
      api.thenTheRenewedSessionIsReturned();
    });

    it('should_return_unauthorized_when_refresh_answers_401', async () => {
      // Given (CU-11 A5)
      api.givenTheServerAnswers(401);

      // When
      await api.whenTheSessionIsRenewed();

      // Then
      api.thenTheAnswerIs('unauthorized');
    });

    it('should_return_unavailable_when_refresh_answers_500', async () => {
      // Given
      api.givenTheServerAnswers(500);

      // When
      await api.whenTheSessionIsRenewed();

      // Then
      api.thenTheAnswerIs('unavailable');
    });

    it('should_return_unavailable_when_refresh_network_fails', async () => {
      // Given
      api.givenTheNetworkFails();

      // When
      await api.whenTheSessionIsRenewed();

      // Then
      api.thenTheAnswerIs('unavailable');
    });

    it('should_return_unavailable_when_refresh_times_out', async () => {
      // Given
      api.givenTheServerNeverAnswers();

      // When
      await api.whenTheSessionIsRenewed();

      // Then
      api.thenTheAnswerIs('unavailable').thenTheRequestWasCancelled();
    });

    it('should_return_unavailable_when_refresh_returns_an_expired_token', async () => {
      // Given
      api.givenTheServerSendsAnExpiredToken();

      // When
      await api.whenTheSessionIsRenewed();

      // Then
      api.thenTheAnswerIs('unavailable');
    });

    it('should_return_unavailable_when_refresh_returns_a_malformed_body', async () => {
      // Given
      api.givenAnAnswerWithoutTheSessionFields();

      // When
      await api.whenTheSessionIsRenewed();

      // Then
      api.thenTheAnswerIs('unavailable');
    });
  });
});
