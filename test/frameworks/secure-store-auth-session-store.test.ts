import {
  type CorruptValueKind,
  SecureStoreAuthSessionTestAPI,
} from '@test/builders/auth-session/secure-store-auth-session-test-api';

describe('SecureStoreAuthSessionStore', () => {
  it('should_load_the_saved_session_when_the_app_opens_again', async () => {
    // Given
    const api = new SecureStoreAuthSessionTestAPI().givenAPlayerSaved();

    // When
    await api.whenTheAppOpensAgain();

    // Then
    api.thenTheyAreStillLoggedIn();
  });

  it('should_load_no_session_when_the_player_logged_out', async () => {
    // Given
    const api = new SecureStoreAuthSessionTestAPI()
      .givenAPlayerSaved()
      .givenTheyLoggedOut();

    // When
    await api.whenTheAppOpensAgain();

    // Then
    api.thenThereIsNoSession();
  });

  it('should_report_no_active_session_when_the_stored_session_has_expired', async () => {
    // Given
    const api = new SecureStoreAuthSessionTestAPI().givenAnExpiredPlayerSaved();

    // When
    await api.whenWeAskIfThereIsAnActiveSession();

    // Then
    api.thenTheSessionIsNotActive();
  });

  it('should_report_an_active_session_when_the_stored_session_is_valid', async () => {
    // Given
    const api = new SecureStoreAuthSessionTestAPI().givenAPlayerSaved();

    // When
    await api.whenWeAskIfThereIsAnActiveSession();

    // Then
    api.thenTheSessionIsActive();
  });

  it('should_report_no_active_session_when_nothing_is_stored', async () => {
    // Given
    const api = new SecureStoreAuthSessionTestAPI();

    // When
    await api.whenWeAskIfThereIsAnActiveSession();

    // Then
    api.thenTheSessionIsNotActive();
  });

  it('should_return_the_session_when_loading_an_active_session', async () => {
    // Given
    const api = new SecureStoreAuthSessionTestAPI().givenAPlayerSaved();

    // When
    await api.whenWeLoadTheActiveSession();

    // Then
    api.thenTheyAreStillLoggedIn();
  });

  it('should_return_null_when_loading_an_expired_session_as_active', async () => {
    // Given
    const api = new SecureStoreAuthSessionTestAPI().givenAnExpiredPlayerSaved();

    // When
    await api.whenWeLoadTheActiveSession();

    // Then
    api.thenThereIsNoSession();
  });

  it.each<CorruptValueKind>([
    'aNotJsonValue',
    'aJsonNull',
    'aValueWithoutTheToken',
    'aValueWithoutTheUser',
    'aValueWithATextExpiry',
    'aValueWithAnUnknownRole',
  ])(
    'should_load_no_session_when_the_stored_value_is_corrupt_%s',
    async (kind) => {
      // Given
      const api =
        new SecureStoreAuthSessionTestAPI().givenTheStoredValueIsDamaged(kind);

      // When
      await api.whenTheAppOpensAgain();

      // Then
      api.thenThereIsNoSession();
    },
  );
});
