import type { AppActivity } from '@application/ports/app-activity';
import { PauseOnBackgroundUseCase } from '@application/use-cases/pause-on-background';

import { FakeAppActivity } from '../fakes/fake-app-activity';
import {
  GameSessionMother,
  type NumberGame,
} from '../game-session/game-session-mother';

/**
 * Testing API: pausing the game when the app goes to the background (CU-06).
 * `given` records whether the app already went to the background and whether
 * the game stopped watching; `when` starts a game with `GameSessionMother`,
 * watches the app with `PauseOnBackgroundUseCase`, replays that and moves the
 * app; `then` checks the game's status and who still watches the app.
 */
export class PauseOnBackgroundTestAPI {
  private wentToTheBackground = false;
  private stoppedWatching = false;
  private readonly activity = new FakeAppActivity();
  private game: NumberGame | undefined;

  /** Names the starting condition: every scenario plays a game in progress. */
  givenAGameInProgress(): this {
    return this;
  }

  givenTheAppAlreadyWentToTheBackground(): this {
    this.wentToTheBackground = true;
    return this;
  }

  givenTheGameStoppedWatchingTheApp(): this {
    this.stoppedWatching = true;
    return this;
  }

  whenTheAppGoesToThe(activity: AppActivity): this {
    this.game = GameSessionMother.aNumberGame();
    const outcome = new PauseOnBackgroundUseCase(this.activity).execute(
      this.game,
    );
    if (outcome.isLeft()) throw outcome.value;
    if (this.wentToTheBackground) this.activity.goTo('background');
    if (this.stoppedWatching) outcome.value();
    this.activity.goTo(activity);
    return this;
  }

  thenTheGameIsPaused(): this {
    expect(this.theGame().status).toBe('paused');
    return this;
  }

  thenTheGameKeepsPlaying(): this {
    expect(this.theGame().status).toBe('playing');
    return this;
  }

  thenNothingWatchesTheApp(): this {
    expect(this.activity.watchers).toBe(0);
    return this;
  }

  private theGame(): NumberGame {
    if (this.game === undefined) {
      throw new Error('PauseOnBackgroundTestAPI: call whenTheAppGoesToThe()');
    }
    return this.game;
  }
}
