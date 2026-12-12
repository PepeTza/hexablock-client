import { LoginTestAPI } from '@test/builders/account/account-test-api';

describe('LoginUseCase', () => {
  let api: LoginTestAPI;

  beforeEach(() => {
    api = new LoginTestAPI();
  });

  it('should_return_the_session_when_the_role_is_allowed', async () => {
    // Given (CU-11)
    api.givenTheAppAllows('admin').givenAnAdminAccount();

    // When
    await api.whenTheyLogIn();

    // Then
    api.thenTheSessionIsReturned();
  });

  it('should_discard_the_session_when_the_role_is_not_allowed', async () => {
    // Given
    api.givenTheAppAllows('admin').givenAPlayerAccount();

    // When
    await api.whenTheyLogIn();

    // Then
    api.thenItIsForbidden().thenNoSessionIsSaved().thenNothingIsAnnounced();
  });

  it('should_accept_an_admin_when_player_and_admin_are_allowed', async () => {
    // Given
    api.givenTheAppAllows('player', 'admin').givenAnAdminAccount();

    // When
    await api.whenTheyLogIn();

    // Then
    api.thenTheSessionIsReturned();
  });

  it('should_save_the_session_when_login_succeeds', async () => {
    // Given
    api.givenAPlayerAccount();

    // When
    await api.whenTheyLogIn();

    // Then
    api.thenTheSessionIsSaved();
  });

  it('should_not_save_the_session_when_login_fails', async () => {
    // Given
    api.givenTheServerRefusesTheCredentials();

    // When
    await api.whenTheyLogIn();

    // Then
    api.thenNoSessionIsSaved();
  });

  it('should_forward_the_failure_when_authentication_fails', async () => {
    // Given
    api.givenTheServerRefusesTheCredentials();

    // When
    await api.whenTheyLogIn();

    // Then
    api.thenTheServerAnswerIsForwarded();
  });

  it('should_reject_without_calling_the_server_when_the_username_is_too_short', async () => {
    // Given (CU-11 step 1)
    api.givenTheUsername('ab');

    // When
    await api.whenTheyLogIn();

    // Then
    api
      .thenTheFormIsRefusedFor({ field: 'username', rule: 'length' })
      .thenTheServerIsNotAsked();
  });

  it('should_reject_when_the_username_has_invalid_characters', async () => {
    // Given
    api.givenTheUsername('ronald-g');

    // When
    await api.whenTheyLogIn();

    // Then
    api
      .thenTheFormIsRefusedFor({ field: 'username', rule: 'characters' })
      .thenTheServerIsNotAsked();
  });

  it('should_reject_when_the_password_exceeds_72_bytes_but_not_72_characters', async () => {
    // Given: 40 "ñ" are 40 characters but 80 bytes in UTF-8.
    api.givenThePassword('ñ'.repeat(40));

    // When
    await api.whenTheyLogIn();

    // Then
    api
      .thenTheFormIsRefusedFor({ field: 'password', rule: 'byteLength' })
      .thenTheServerIsNotAsked();
  });

  it('should_publish_session_started_when_login_succeeds', async () => {
    // Given
    api.givenAPlayerAccount();

    // When
    await api.whenTheyLogIn();

    // Then
    api.thenSessionStartedIsAnnounced();
  });

  it('should_not_publish_session_started_when_login_fails', async () => {
    // Given
    api.givenTheServerRefusesTheCredentials();

    // When
    await api.whenTheyLogIn();

    // Then
    api.thenNothingIsAnnounced();
  });
});
