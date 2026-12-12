import { LoggingTestAPI } from '@test/builders/logging/logging-test-api';

describe('LoggingCommandServiceDecorator', () => {
  let api: LoggingTestAPI;

  beforeEach(() => {
    api = new LoggingTestAPI();
  });

  describe.each(['sync', 'async'] as const)('%s', (mode) => {
    it('should_return_the_result_unchanged_when_the_service_succeeds', async () => {
      // Given
      api.givenTheServiceSucceeds();

      // When
      await api.whenItRunsAs(mode);

      // Then
      api.thenTheResultIsUnchanged();
    });

    it('should_log_only_the_name_and_the_duration_when_no_description_is_given', async () => {
      // Given
      api.givenTheServiceSucceeds().givenTheServiceTakesMs(12);

      // When
      await api.whenItRunsAs(mode);

      // Then
      api.thenItLoggedSuccessesWith({ durationMs: 12 });
    });

    it('should_log_only_the_described_fields_when_a_description_is_given', async () => {
      // Given
      api
        .givenTheServiceSucceeds()
        .givenTheServiceTakesMs(40)
        .givenTheDecoratorDescribesTheMoveAndTheStatus();

      // When
      await api.whenItRunsAs(mode);

      // Then
      api.thenItLoggedSuccessesWith({
        durationMs: 40,
        input: { gameId: 'hexa-lines', move: 'place-a' },
        output: { status: 'playing' },
      });
    });

    it('should_log_only_the_described_output_when_the_description_has_no_input', async () => {
      // Given
      api
        .givenTheServiceSucceeds()
        .givenTheServiceTakesMs(40)
        .givenTheDecoratorDescribesOnlyTheStatus();

      // When
      await api.whenItRunsAs(mode);

      // Then
      api.thenItLoggedSuccessesWith({
        durationMs: 40,
        output: { status: 'playing' },
      });
    });

    it('should_log_no_trace_of_the_password_or_the_token_when_the_service_succeeds_without_a_description', async () => {
      // Given
      api.givenTheCommandHasAPassword().givenTheServiceAnswersWithAToken();

      // When
      await api.whenItRunsAs(mode);

      // Then
      api.thenTheLogsKeepNoTraceOfThePasswordOrTheToken();
    });

    it('should_log_no_trace_of_the_password_when_the_service_fails_without_a_description', async () => {
      // Given
      api
        .givenTheCommandHasAPassword()
        .givenTheServiceFails('Invalid credentials');

      // When
      await api.whenItRunsAs(mode);

      // Then
      api.thenTheLogsKeepNoTraceOfThePasswordOrTheToken();
    });

    it('should_return_the_failure_and_log_only_its_message_and_duration_when_the_service_fails_without_a_description', async () => {
      // Given
      api.givenTheServiceFails('level missing').givenTheServiceTakesMs(4);

      // When
      await api.whenItRunsAs(mode);

      // Then
      api
        .thenTheFailureReachesTheCaller()
        .thenItLoggedAFailureWith({ durationMs: 4, error: 'level missing' });
    });

    it('should_log_the_described_input_but_no_output_when_the_service_fails', async () => {
      // Given
      api
        .givenTheServiceFails('level missing')
        .givenTheServiceTakesMs(6)
        .givenTheDecoratorDescribesTheMoveAndTheStatus();

      // When
      await api.whenItRunsAs(mode);

      // Then
      api.thenItLoggedAFailureWith({
        durationMs: 6,
        error: 'level missing',
        input: { gameId: 'hexa-lines', move: 'place-a' },
      });
    });

    it('should_log_the_raw_failure_and_let_it_through_when_the_service_throws', async () => {
      // Given
      api
        .givenTheServiceThrows('raw failure')
        .givenTheServiceTakesMs(8)
        .givenTheDecoratorDescribesTheMoveAndTheStatus();

      // When
      await api.whenItRunsAs(mode);

      // Then
      api.thenTheThrownErrorReachesTheCaller().thenItLoggedAFailureWith({
        durationMs: 8,
        error: 'Error: raw failure',
        input: { gameId: 'hexa-lines', move: 'place-a' },
      });
    });
  });

  it('should_log_each_move_with_its_own_variant_when_one_decorator_wraps_moves_of_different_variants', async () => {
    // Given
    api
      .givenTheMoves(
        { gameId: 'hexa-lines', move: 'drop-piece' },
        { gameId: 'hexa-merge', move: 'slide-east' },
      )
      .givenTheServiceTakesMs(3)
      .givenTheDecoratorDescribesTheMoveAndTheStatus();

    // When
    await api.whenItRunsAs('sync');

    // Then
    api.thenItLoggedSuccessesWith(
      {
        durationMs: 3,
        input: { gameId: 'hexa-lines', move: 'drop-piece' },
        output: { status: 'playing' },
      },
      {
        durationMs: 3,
        input: { gameId: 'hexa-merge', move: 'slide-east' },
        output: { status: 'playing' },
      },
    );
  });
});
