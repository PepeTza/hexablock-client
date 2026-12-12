import { AuthorizationTestAPI } from '@test/builders/authorization/authorization-test-api';

describe('AsyncAuthorizationCommandServiceDecorator', () => {
  let api: AuthorizationTestAPI;

  beforeEach(() => {
    api = new AuthorizationTestAPI();
  });

  it('should_answer_with_the_denied_result_without_running_the_use_case_when_there_is_no_session', async () => {
    // Given
    api.givenThereIsNoSession();

    // When
    await api.whenTheUseCaseIsRequestedFor('hexa-lines');

    // Then
    api.thenTheUseCaseDidNotRun().thenTheCallerGetsTheDeniedAnswer();
  });

  it('should_run_the_use_case_when_the_session_is_active', async () => {
    // Given
    api.givenAnActiveSession();

    // When
    await api.whenTheUseCaseIsRequestedFor('hexa-lines');

    // Then
    api.thenTheUseCaseRanTheCommand().thenTheCallerGetsTheUseCaseAnswer();
  });
});
