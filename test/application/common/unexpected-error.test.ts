import { UnexpectedErrorTestAPI } from '@test/builders/unexpected-error/unexpected-error-test-api';

describe('UnexpectedError', () => {
  let api: UnexpectedErrorTestAPI;

  beforeEach(() => {
    api = new UnexpectedErrorTestAPI();
  });

  it('should_keep_the_error_as_its_cause_and_name_its_type_in_the_message_when_wrapping_an_error', () => {
    // Given
    api.givenTheFailureIsATypeError('storage corrupted');

    // When
    api.whenItIsWrapped();

    // Then
    api
      .thenItIsAnUnexpectedError()
      .thenTheCauseIsTheOriginalFailure()
      .thenTheMessageIs('TypeError: storage corrupted');
  });

  it('should_keep_the_value_as_its_cause_and_its_text_as_the_message_when_wrapping_a_non_error', () => {
    // Given
    api.givenTheFailureIsTheValue('raw failure');

    // When
    api.whenItIsWrapped();

    // Then
    api
      .thenItIsAnUnexpectedError()
      .thenTheCauseIsTheOriginalFailure()
      .thenTheMessageIs('raw failure');
  });
});
