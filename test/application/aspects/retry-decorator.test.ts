import { RetryTestAPI } from '@test/builders/retry/retry-test-api';

describe('AsyncRetryCommandServiceDecorator', () => {
  let api: RetryTestAPI;

  beforeEach(() => {
    api = new RetryTestAPI();
  });

  it('should_retry_with_growing_waits_when_the_answer_asks_for_it', async () => {
    // Given
    api.givenTheUseCaseLeavesWorkForRuns(2);

    // When
    await api.whenTheUseCaseRuns();

    // Then
    api
      .thenItWaitedMs([2000, 4000])
      .thenTheUseCaseRanTimes(3)
      .thenTheWorkLeftIs(0);
  });

  it('should_stop_with_the_last_answer_after_the_last_wait_when_work_keeps_being_left', async () => {
    // Given
    api.givenTheUseCaseLeavesWorkForRuns(10);

    // When
    await api.whenTheUseCaseRuns();

    // Then
    api
      .thenItWaitedMs([2000, 4000, 8000])
      .thenTheUseCaseRanTimes(4)
      .thenTheWorkLeftIs(7);
  });

  it('should_not_retry_when_the_first_answer_leaves_no_work', async () => {
    // Given
    api.givenTheUseCaseFinishesAtOnce();

    // When
    await api.whenTheUseCaseRuns();

    // Then
    api.thenItWaitedMs([]).thenTheUseCaseRanTimes(1).thenTheWorkLeftIs(0);
  });
});
