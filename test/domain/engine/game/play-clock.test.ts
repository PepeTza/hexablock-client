import { PlayClock } from '@domain/engine/game/play-clock';
import {
  aPaintSession,
  FakeClock,
  paint,
  PAINT_CELLS,
} from '@test/builders/game-session-test-builder';

describe('PlayClock', () => {
  it('should_count_the_time_played_when_the_game_is_never_paused', () => {
    // Arrange
    const clock = new FakeClock();
    const playClock = new PlayClock(aPaintSession(), clock.now);

    // Act
    clock.advance(4_000);

    // Assert
    expect(playClock.elapsedMs).toBe(4_000);
  });

  it('should_leave_out_the_time_spent_paused_when_the_game_resumes', () => {
    // Arrange
    const clock = new FakeClock();
    const session = aPaintSession();
    const playClock = new PlayClock(session, clock.now);

    // Act
    clock.advance(1_000);
    session.pause();
    clock.advance(60_000);
    const whilePaused = playClock.elapsedMs;
    session.resume();
    clock.advance(2_000);

    // Assert (RN-07)
    expect(whilePaused).toBe(1_000);
    expect(playClock.elapsedMs).toBe(3_000);
  });

  it('should_stop_counting_when_the_game_ends', () => {
    // Arrange
    const clock = new FakeClock();
    const session = aPaintSession(1);
    const playClock = new PlayClock(session, clock.now);

    // Act
    clock.advance(5_000);
    paint(session, PAINT_CELLS[0]);
    clock.advance(30_000);

    // Assert
    expect(session.outcome).toBe('victory');
    expect(playClock.elapsedMs).toBe(5_000);
  });

  it('should_stay_stopped_when_a_game_paused_mid_resolution_ends_on_resume', () => {
    // Arrange: the winning move is still being shown when the app pauses.
    const clock = new FakeClock();
    const session = aPaintSession(1);
    const playClock = new PlayClock(session, clock.now);
    clock.advance(2_000);
    session.applyMove({ cell: PAINT_CELLS[0] });
    session.pause();
    clock.advance(10_000);

    // Act
    session.resume();
    clock.advance(10_000);

    // Assert (D-22: resume goes straight to the end)
    expect(session.status).toBe('finished');
    expect(playClock.elapsedMs).toBe(2_000);
  });
});
