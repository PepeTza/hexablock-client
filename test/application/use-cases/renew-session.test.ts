import { RenewSessionTestAPI } from '@test/builders/account/renew-session-test-api';

describe('RenewSessionUseCase', () => {
  let api: RenewSessionTestAPI;

  beforeEach(() => {
    api = new RenewSessionTestAPI();
  });

  it('should_save_the_renewed_session_when_the_player_has_an_active_session', async () => {
    // Given (CU-11, RNF-10)
    api.givenTheSessionIs('active').givenTheServerRenewsTheToken();

    // When
    await api.whenTheAppOpens();

    // Then
    api
      .thenTheOutcomeIs('renewed')
      .thenTheServerWasCalledWithTheCurrentToken()
      .thenTheRenewedSessionIsStored();
  });

  it('should_keep_the_current_session_when_the_server_is_unavailable', async () => {
    // Given (CU-11)
    api.givenTheSessionIs('active').givenTheServerIsUnavailable();

    // When
    await api.whenTheAppOpens();

    // Then
    api.thenTheOutcomeIs('unavailable').thenTheCurrentSessionIsKept();
  });

  it('should_end_the_session_when_the_server_rejects_the_token', async () => {
    // Given (CU-11 A5)
    api.givenTheSessionIs('active').givenTheServerRejectsTheToken();

    // When
    await api.whenTheAppOpens();

    // Then
    api.thenTheOutcomeIs('unauthorized').thenNoSessionIsStored();
  });

  it.each(['none', 'expired'] as const)(
    'should_not_call_the_server_when_there_is_no_active_session_%s',
    async (session) => {
      // Given
      api.givenTheSessionIs(session);

      // When
      await api.whenTheAppOpens();

      // Then
      api.thenTheOutcomeIs('guest').thenTheServerWasNotCalled();
    },
  );
});
