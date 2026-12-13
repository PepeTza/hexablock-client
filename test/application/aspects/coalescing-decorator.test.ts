import { CoalescingTestAPI } from '@test/builders/coalescing/coalescing-test-api';

describe('AsyncCoalescingCommandServiceDecorator', () => {
  let api: CoalescingTestAPI;

  beforeEach(() => {
    api = new CoalescingTestAPI();
  });

  it('should_run_once_when_nothing_else_is_running', async () => {
    // Given
    api.givenMoreCallsArriveDuringTheRun(0);

    // When
    await api.whenTheUseCaseIsCalled();

    // Then
    api.thenTheUseCaseRanTimes(1).thenEveryCallerGetsTheAnswerOfRun(1);
  });

  it('should_run_one_more_pass_shared_by_every_caller_when_calls_arrive_during_a_run', async () => {
    // Given
    api.givenMoreCallsArriveDuringTheRun(2);

    // When
    await api.whenTheUseCaseIsCalled();

    // Then
    api.thenTheUseCaseRanTimes(2).thenEveryCallerGetsTheAnswerOfRun(2);
  });

  it('should_start_a_new_run_when_called_after_one_finished', async () => {
    // Given
    api.givenARunAlreadyFinished();

    // When
    await api.whenTheUseCaseIsCalled();

    // Then
    api.thenTheUseCaseRanTimes(2).thenEveryCallerGetsTheAnswerOfRun(2);
  });

  it('should_run_one_more_pass_when_a_call_arrives_right_after_the_last_pass_ended', async () => {
    // Given (#330): a game finished offline right as the sync ends.

    // When
    await api.whenALateCallArrivesAtEachMomentAfterTheLastPass(10);

    // Then
    api.thenTheUseCaseRanTimesAtEveryMoment(2);
  });
});
