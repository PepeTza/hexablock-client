import { HttpClientTestAPI } from '@test/builders/http-api/http-client-test-api';

describe('HttpClient', () => {
  let api: HttpClientTestAPI;

  beforeEach(() => {
    api = new HttpClientTestAPI();
  });

  it('should_return_unreachable_when_the_network_fails', async () => {
    // Given
    api.givenTheNetworkFails();

    // When
    await api.whenSendingTo('/health');

    // Then
    api.thenItIsUnreachable();
  });

  it('should_cancel_and_return_unreachable_when_the_request_times_out', async () => {
    // Given
    api.givenTheServerNeverAnswers();

    // When
    await api.whenSendingTo('/health');

    // Then
    api.thenItIsUnreachable().thenTheRequestWasCancelled();
  });

  it('should_send_bearer_token_and_json_body_when_provided', async () => {
    // Given
    api
      .givenBaseUrlWithoutTrailingSlash()
      .givenABearerToken()
      .givenAJsonBody({ score: 42 })
      .givenTheServerAnswers(200);

    // When
    await api.whenSendingTo('/scores');

    // Then
    api
      .thenTheRequestWas('POST', 'scores')
      .thenTheTokenWasSent()
      .thenTheBodySentWas({ score: 42 });
  });

  it('should_return_null_body_when_ok_response_has_invalid_json', async () => {
    // Given / When
    await api.whenSendingToInvalidJsonResponse('/health');

    // Then
    api.thenTheResponseBodyIsNull();
  });
});
