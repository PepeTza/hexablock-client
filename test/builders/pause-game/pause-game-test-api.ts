import { PauseGameUseCase } from '@application/use-cases/pause-game';
import type { GameStatus } from '@domain/engine/game/session-states';

import {
  cell,
  GameSessionMother,
  type NumberGame,
} from '../game-session/game-session-mother';

/**
 * Testing API: pausing and resuming a game from the pause menu (CU-06).
 * `given` records whether the game is paused or already won; `when` starts
 * the number game with `GameSessionMother`, replays that and runs
 * `PauseGameUseCase`; `then` checks the status it returns.
 */
export class PauseGameTestAPI {
  private paused = false;
  private won = false;
  private status: GameStatus | undefined;

  givenTheGameIsPaused(): this {
    this.paused = true;
    return this;
  }

  /** The only cell of the board was filled and its move resolved. */
  givenTheGameIsFinished(): this {
    this.won = true;
    return this;
  }

  whenThePlayerPauses(): this {
    return this.run('pause');
  }

  whenThePlayerResumes(): this {
    return this.run('resume');
  }

  thenTheGameIsPlaying(): this {
    expect(this.result()).toBe('playing');
    return this;
  }

  thenTheGameIsPaused(): this {
    expect(this.result()).toBe('paused');
    return this;
  }

  thenTheGameIsFinished(): this {
    expect(this.result()).toBe('finished');
    return this;
  }

  private run(action: 'pause' | 'resume'): this {
    const outcome = new PauseGameUseCase().execute({
      gameId: 'a-number-game',
      engine: this.theGame(),
      action,
    });
    if (outcome.isLeft()) throw outcome.value;
    this.status = outcome.value.status;
    return this;
  }

  private theGame(): NumberGame {
    const game = GameSessionMother.aNumberGame({
      radius: this.won ? 0 : 1,
    });
    if (this.won) {
      game.applyMove({ cell: cell(0, 0), value: 1 });
      game.resolutionDone();
    }
    if (this.paused) game.pause();
    return game;
  }

  private result(): GameStatus {
    if (this.status === undefined) {
      throw new Error('PauseGameTestAPI: call a when method first');
    }
    return this.status;
  }
}
