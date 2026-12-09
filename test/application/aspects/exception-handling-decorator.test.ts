import { ExceptionHandlingTestAPI } from '../../builders/exception-handling/exception-handling-test-api';

describe('ExceptionHandlingCommandServiceDecorator', () => {
  let api: ExceptionHandlingTestAPI;

  beforeEach(() => {
    api = new ExceptionHandlingTestAPI();
  });

  describe.each(['sync', 'async'] as const)('%s', (mode) => {
    it('should_return_the_result_unchanged_when_the_service_succeeds', async () => {
      // Given
      api.givenTheServiceReturns(4);

      // When
      await api.whenItRunsAs(mode);

      // Then
      api.thenTheResultIs(4);
    });

    it('should_fail_with_an_unexpected_error_when_the_service_throws_an_error', async () => {
      // Given
      api.givenTheServiceThrows('unexpected failure');

      // When
      await api.whenItRunsAs(mode);

      // Then
      api
        .thenItFailsUnexpectedly()
        .thenTheCauseIsWhatWasThrown()
        .thenTheMessageIs('RangeError: unexpected failure');
    });

    it('should_fail_with_an_unexpected_error_when_the_service_throws_a_non_error', async () => {
      // Given
      api.givenTheServiceThrowsTheValue('plain failure');

      // When
      await api.whenItRunsAs(mode);

      // Then
      api
        .thenItFailsUnexpectedly()
        .thenTheCauseIsWhatWasThrown()
        .thenTheMessageIs('plain failure');
    });
  });
});
