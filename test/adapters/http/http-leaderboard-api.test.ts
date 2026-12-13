import { LeaderboardHttpTestAPI } from '@test/builders/http-api/leaderboard-http-test-api';

describe('HttpLeaderboardApi', () => {
  let api: LeaderboardHttpTestAPI;

  beforeEach(() => {
    api = new LeaderboardHttpTestAPI();
  });

  it('should_request_the_global_table_when_no_level_is_chosen', async () => {
    // Given (CU-14, RN-34)
    api.givenTheServerSendsTheTable();

    // When
    await api.whenThePlayerOpens('hexa-fit');

    // Then
    api.thenTheRequestWas('GET', 'leaderboard/hexa-fit').thenTheTokenWasSent();
  });

  it('should_send_the_encoded_level_id_when_a_level_is_chosen', async () => {
    // Given
    api.givenTheServerSendsTheTable();

    // When
    await api.whenThePlayerOpens('hexa-fit', 'fit/1');

    // Then
    api.thenTheRequestWas('GET', 'leaderboard/hexa-fit?levelId=fit%2F1');
  });

  it('should_translate_the_contract_body_when_the_server_answers_200', async () => {
    // Given
    api.givenTheServerSendsTheTable();

    // When
    await api.whenThePlayerOpens('hexa-fit');

    // Then
    api.thenTheTableIsReturned();
  });

  it('should_leave_the_player_without_a_row_when_the_table_has_no_score_of_theirs', async () => {
    // Given (CU-14 A3)
    api.givenTheServerSendsATableWithoutThePlayer();

    // When
    await api.whenThePlayerOpens('hexa-fit');

    // Then
    api.thenTheTableHasNoRowOfThePlayer();
  });

  it('should_return_unavailable_when_the_body_cannot_be_read', async () => {
    // Given
    api.givenATableWithAnUnreadableDate();

    // When
    await api.whenThePlayerOpens('hexa-fit');

    // Then
    api.thenTheAnswerIs('unavailable');
  });

  it('should_return_unavailable_when_the_player_row_cannot_be_read', async () => {
    // Given
    api.givenATableWithAnUnreadablePlayerRow();

    // When
    await api.whenThePlayerOpens('hexa-fit');

    // Then
    api.thenTheAnswerIs('unavailable');
  });

  it.each([
    ['entry rank', () => api.givenATableWithAFractionalEntryRank()],
    ['entry score', () => api.givenATableWithAFractionalEntryScore()],
    ['player rank', () => api.givenATableWithAFractionalPlayerRank()],
    ['player score', () => api.givenATableWithAFractionalPlayerScore()],
  ] as const)(
    'should_return_unavailable_when_%s_is_not_an_integer',
    async (_field, setup) => {
      // Given
      setup();

      // When
      await api.whenThePlayerOpens('hexa-fit');

      // Then
      api.thenTheAnswerIs('unavailable');
    },
  );

  it('should_return_unauthorized_when_the_server_answers_401', async () => {
    // Given (CU-11 A5)
    api.givenTheServerAnswers(401);

    // When
    await api.whenThePlayerOpens('hexa-lines');

    // Then
    api.thenTheAnswerIs('unauthorized');
  });

  it.each([400, 404])(
    'should_return_not_found_when_the_server_answers_%i',
    async (status) => {
      // Given
      api.givenTheServerAnswers(status);

      // When
      await api.whenThePlayerOpens('hexa-lines', 'bad');

      // Then
      api.thenTheAnswerIs('not-found');
    },
  );

  it('should_return_unavailable_when_the_request_fails', async () => {
    // Given (CU-14 A2)
    api.givenTheNetworkFails();

    // When
    await api.whenThePlayerOpens('hexa-lines');

    // Then
    api.thenTheAnswerIs('unavailable');
  });
});
