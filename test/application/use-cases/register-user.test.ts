import { RegisterUserTestAPI } from '@test/builders/account/account-test-api';

describe('RegisterUserUseCase', () => {
  let api: RegisterUserTestAPI;

  beforeEach(() => {
    api = new RegisterUserTestAPI();
  });

  it('should_save_the_session_when_registration_succeeds', async () => {
    // Given (CU-10)
    api.givenTheUsername('test_player');

    // When
    await api.whenThePlayerRegisters();

    // Then
    api.thenTheSessionIsReturned().thenTheSessionIsSaved();
  });

  it('should_return_username_taken_when_the_server_reports_a_conflict', async () => {
    // Given (CU-10 A2)
    api.givenTheUsernameIsTaken();

    // When
    await api.whenThePlayerRegisters();

    // Then
    api
      .thenTheServerAnswerIsForwarded()
      .thenNoSessionIsSaved()
      .thenNothingIsAnnounced();
  });

  it('should_reject_without_calling_the_server_when_the_format_is_invalid', async () => {
    // Given (CU-10 step 1)
    api.givenTheUsername('ab').givenThePassword('short');

    // When
    await api.whenThePlayerRegisters();

    // Then
    api
      .thenTheFormIsRefusedFor(
        { field: 'username', rule: 'length' },
        { field: 'password', rule: 'length' },
      )
      .thenTheServerIsNotAsked();
  });

  it('should_publish_session_started_when_registration_succeeds', async () => {
    // Given (CU-10 step 8)
    api.givenTheUsername('test_player');

    // When
    await api.whenThePlayerRegisters();

    // Then
    api.thenSessionStartedIsAnnounced();
  });
});
