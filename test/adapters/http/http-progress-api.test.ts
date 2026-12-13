import { ProgressHttpTestAPI } from '@test/builders/http-api/progress-http-test-api';

describe('HttpProgressApi', () => {
  let api: ProgressHttpTestAPI;

  beforeEach(() => {
    api = new ProgressHttpTestAPI();
  });

  describe('push', () => {
    it('should_send_the_contract_body_when_pushing_progress', async () => {
      // Given (CU-12): one completed Sort level (0 = no stars) and one started.
      api.givenTheHighScoreOnThePhone(120).givenTheServerMerges();

      // When
      await api.whenThePhonePushes(
        { id: 'sort-01', completed: true, bestScore: 300, stars: 0 },
        { id: 'sort-02', completed: false, bestScore: 0, stars: 0 },
      );

      // Then
      api
        .thenTheRequestWas('PUT', 'progress/hexa-sort')
        .thenTheTokenWasSent()
        .thenTheBodySentWas({
          gameId: 'hexa-sort',
          bestScore: 120,
          levels: [{ levelId: 'sort-01', bestScore: 300, stars: null }],
        });
    });

    it('should_turn_the_answer_into_domain_progress_when_the_server_merges', async () => {
      // Given (RN-36)
      api.givenTheServerMerges({
        levelId: 'sort-01',
        bestScore: 450,
        stars: null,
      });

      // When
      await api.whenThePhonePushes();

      // Then
      api.thenTheMergedProgressIs({
        id: 'sort-01',
        completed: true,
        bestScore: 450,
        stars: 0,
      });
    });

    it('should_retry_later_when_the_answer_is_malformed', async () => {
      // Given
      api.givenAnUnreadableAnswer();

      // When
      await api.whenThePhonePushes();

      // Then
      api.thenTheAnswerIs('retry-later');
    });

    it('should_retry_later_when_the_answer_is_for_another_game', async () => {
      // Given
      api.givenTheServerMergesAnotherGame();

      // When
      await api.whenThePhonePushes();

      // Then
      api.thenTheAnswerIs('retry-later');
    });

    it('should_report_invalid_when_the_server_answers_400', async () => {
      // Given
      api.givenTheServerAnswers(400);

      // When
      await api.whenThePhonePushes();

      // Then
      api.thenTheAnswerIs('invalid');
    });

    it('should_report_unauthorized_when_the_server_answers_401', async () => {
      // Given (CU-11 A5)
      api.givenTheServerAnswers(401);

      // When
      await api.whenThePhonePushes();

      // Then
      api.thenTheAnswerIs('unauthorized');
    });

    it('should_retry_later_when_the_network_fails', async () => {
      // Given (CU-12 A1)
      api.givenTheNetworkFails();

      // When
      await api.whenThePhonePushes();

      // Then
      api.thenTheAnswerIs('retry-later');
    });

    it.each([
      ['bestScore', () => api.givenAFractionalBestScore()],
      ['level bestScore', () => api.givenAFractionalLevelScore()],
      ['stars', () => api.givenAFractionalStars()],
    ] as const)(
      'should_return_retry_later_when_%s_is_not_an_integer',
      async (_field, setup) => {
        // Given
        setup();

        // When
        await api.whenThePhonePushes();

        // Then
        api.thenTheAnswerIs('retry-later');
      },
    );
  });

  describe('pull', () => {
    it('should_turn_the_account_progress_into_domain_progress_when_the_server_answers', async () => {
      // Given (CU-11 step 3)
      api.givenTheAccountProgressOnTheServer({
        levelId: 'sort-01',
        bestScore: 450,
        stars: 2,
      });

      // When
      await api.whenTheAccountProgressIsPulled();

      // Then
      api
        .thenTheRequestWas('GET', 'progress')
        .thenTheTokenWasSent()
        .thenThePulledProgressIs({
          id: 'sort-01',
          completed: true,
          bestScore: 450,
          stars: 2,
        });
    });

    it('should_report_unauthorized_when_the_server_answers_401', async () => {
      // Given
      api.givenTheServerAnswers(401);

      // When
      await api.whenTheAccountProgressIsPulled();

      // Then
      api.thenTheAnswerIs('unauthorized');
    });

    it('should_retry_later_when_one_progress_cannot_be_read', async () => {
      // Given
      api.givenAnUnreadableProgressList();

      // When
      await api.whenTheAccountProgressIsPulled();

      // Then
      api.thenTheAnswerIs('retry-later');
    });
  });
});
