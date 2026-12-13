import { ScoreHttpTestAPI } from '@test/builders/http-api/score-http-test-api';

describe('HttpScoreApi', () => {
  let api: ScoreHttpTestAPI;

  beforeEach(() => {
    api = new ScoreHttpTestAPI();
  });

  it('should_send_the_contract_body_with_the_bearer_token', async () => {
    // Given (CU-13)
    api.givenTheServerAnswers(201);

    // When
    await api.whenTheScoreIsSent();

    // Then
    api
      .thenTheRequestWas('POST', 'scores')
      .thenTheTokenWasSent()
      .thenTheScoreWasSentAsTheContract();
  });

  it.each([
    [201, 'accepted'],
    [200, 'accepted'],
    [422, 'implausible'],
    [400, 'invalid'],
    [401, 'unauthorized'],
    [429, 'retry-later'],
    [500, 'retry-later'],
  ] as const)(
    'should_map_status_to_result_when_the_server_answers_%i',
    async (status, expected) => {
      // Given
      api.givenTheServerAnswers(status);

      // When
      await api.whenTheScoreIsSent();

      // Then
      api.thenTheAnswerIs(expected);
    },
  );

  it('should_return_retry_later_when_the_network_fails', async () => {
    // Given (CU-13 A2)
    api.givenTheNetworkFails();

    // When
    await api.whenTheScoreIsSent();

    // Then
    api.thenTheAnswerIs('retry-later');
  });
});
