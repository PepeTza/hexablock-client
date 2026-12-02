import { PauseOnBackgroundUseCase } from '@application/use-cases/pause-on-background';
import {
  aPaintSession,
  FakeAppActivity,
} from '@test/builders/game-session-test-builder';

describe('PauseOnBackgroundUseCase', () => {
  it('should_pause_the_game_when_the_app_goes_to_the_background', () => {
    // Arrange
    const activity = new FakeAppActivity();
    const session = aPaintSession();
    new PauseOnBackgroundUseCase(activity).execute(session);

    // Act
    activity.goTo('background');

    // Assert (CU-06 step 1, RN-07)
    expect(session.status).toBe('paused');
  });

  it('should_keep_the_game_paused_when_the_app_comes_back', () => {
    // Arrange
    const activity = new FakeAppActivity();
    const session = aPaintSession();
    new PauseOnBackgroundUseCase(activity).execute(session);
    activity.goTo('background');

    // Act
    activity.goTo('foreground');

    // Assert (CU-06 A3: never resumes on its own)
    expect(session.status).toBe('paused');
  });

  it('should_keep_playing_when_the_app_only_comes_to_the_foreground', () => {
    // Arrange
    const activity = new FakeAppActivity();
    const session = aPaintSession();
    new PauseOnBackgroundUseCase(activity).execute(session);

    // Act
    activity.goTo('foreground');

    // Assert
    expect(session.status).toBe('playing');
  });

  it('should_leave_the_game_alone_when_it_stopped_watching', () => {
    // Arrange
    const activity = new FakeAppActivity();
    const session = aPaintSession();
    const outcome = new PauseOnBackgroundUseCase(activity).execute(session);
    outcome.fold(
      () => undefined,
      (stopWatching) => stopWatching(),
    );

    // Act
    activity.goTo('background');

    // Assert
    expect(outcome.isRight()).toBe(true);
    expect(session.status).toBe('playing');
    expect(activity.watchers).toBe(0);
  });
});
