import { PlayClockTestAPI } from '@test/builders/game-session/play-clock-test-api';

describe('PlayClock', () => {
  it('should_count_the_time_played_when_the_game_is_never_paused', () => {
    // Given
    const api = new PlayClockTestAPI();

    // When
    api.whenTimePasses(4_000);

    // Then
    api.thenThePlayedTimeIs(4_000);
  });

  it('should_leave_out_the_time_spent_paused_when_the_game_resumes', () => {
    // Given
    const api = new PlayClockTestAPI().givenTheyPlayedFor(1_000);

    // When
    api.whenPausingFor(60_000).whenResumingAndPlayingFor(2_000);

    // Then: RN-07.
    api.thenThePlayedTimeWhilePausedWas(1_000).thenThePlayedTimeIs(3_000);
  });

  it('should_stop_counting_when_the_game_ends', () => {
    // Given
    const api = new PlayClockTestAPI()
      .givenAGameWonInOneMove()
      .givenTheyPlayedFor(5_000);

    // When
    api.whenTheyWinAndTimePasses(30_000);

    // Then
    api.thenTheGameEndedWith('victory').thenThePlayedTimeIs(5_000);
  });

  it('should_stay_stopped_when_a_game_paused_mid_resolution_ends_on_resume', () => {
    // Given: the winning move is still being shown when the app pauses.
    const api = new PlayClockTestAPI()
      .givenAGameWonInOneMove()
      .givenTheyPlayedFor(2_000)
      .givenTheWinningMoveIsStillResolving()
      .givenTheyPaused()
      .givenTimePassesWhilePaused(10_000);

    // When
    api.whenResumingAndPlayingFor(10_000);

    // Then: D-22, resume goes straight to the end.
    api.thenTheStatusIs('finished').thenThePlayedTimeIs(2_000);
  });

  it('should_report_whole_milliseconds_when_the_clock_ticks_in_fractions', () => {
    // Given
    const api = new PlayClockTestAPI().givenTheyPlayedFor(1_250.4);

    // When
    api.whenTimePasses(2_643.655);

    // Then: high-resolution clocks like performance.now() still yield whole ms.
    api.thenThePlayedTimeIs(3_894);
  });
});
