import {
  CACHE_INTERVAL_MS,
  CachingTestAPI,
} from '@test/builders/caching/caching-test-api';

describe('AsyncCachingCommandServiceDecorator', () => {
  let api: CachingTestAPI;

  beforeEach(() => {
    api = new CachingTestAPI();
  });

  it('should_reuse_the_answer_when_the_same_query_repeats_within_the_interval', async () => {
    // Given
    api.givenTheQueryAlreadyRan('the global table', CACHE_INTERVAL_MS - 1);

    // When
    await api.whenTheQueryRuns('the global table');

    // Then
    api.thenTheUseCaseRanTimes(1).thenTheAnswerComesFromRun(1);
  });

  it('should_run_the_use_case_again_when_the_interval_has_passed', async () => {
    // Given
    api.givenTheQueryAlreadyRan('the global table', CACHE_INTERVAL_MS);

    // When
    await api.whenTheQueryRuns('the global table');

    // Then
    api.thenTheUseCaseRanTimes(2).thenTheAnswerComesFromRun(2);
  });

  it('should_keep_separate_answers_when_the_queries_differ', async () => {
    // Given
    api.givenTheQueryAlreadyRan('the global table');

    // When
    await api.whenTheQueryRuns('the level 3 table');

    // Then
    api.thenTheUseCaseRanTimes(2).thenTheAnswerComesFromRun(2);
  });

  it('should_not_cache_the_answer_when_the_policy_rejects_it', async () => {
    // Given
    api
      .givenTheFirstAnswerIsRejectedByThePolicy()
      .givenTheQueryAlreadyRan('the global table');

    // When
    await api.whenTheQueryRuns('the global table');

    // Then
    api.thenTheUseCaseRanTimes(2).thenTheAnswerComesFromRun(2);
  });

  it('should_not_cache_the_failure_when_the_use_case_fails_even_if_the_policy_caches_every_answer', async () => {
    // Given
    api
      .givenThePolicyCachesEveryAnswer()
      .givenTheFirstRunFails()
      .givenTheQueryAlreadyRan('the global table');

    // When
    await api.whenTheQueryRuns('the global table');

    // Then
    api.thenTheUseCaseRanTimes(2).thenTheAnswerComesFromRun(2);
  });

  it('should_return_the_answer_but_not_keep_it_when_the_cache_is_cleared_during_the_run', async () => {
    // Given (#330): another account logs in while the table loads.
    api.givenTheCacheIsClearedWhileTheQueryRuns('the global table');

    // When
    await api.whenTheQueryRuns('the global table');

    // Then
    api
      .thenTheEarlierCallerGotTheAnswerOfRun(1)
      .thenTheUseCaseRanTimes(2)
      .thenTheAnswerComesFromRun(2);
  });

  it('should_run_the_use_case_again_when_the_cache_was_cleared', async () => {
    // Given
    api
      .givenTheQueryAlreadyRan('the global table')
      .givenTheCacheWasClearedSince();

    // When
    await api.whenTheQueryRuns('the global table');

    // Then
    api.thenTheUseCaseRanTimes(2).thenTheAnswerComesFromRun(2);
  });
});
