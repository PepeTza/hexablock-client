import type { GameOutcome } from '@domain/engine/events/domain-event';
import { PlayClock } from '@domain/engine/game/play-clock';
import type { GameStatus } from '@domain/engine/game/session-states';
import { FakeClock } from '@test/builders/fakes/fake-clock';

import {
  cell,
  GameSessionMother,
  type NumberGame,
} from './game-session-mother';

type EarlierStep =
  | { readonly kind: 'time'; readonly ms: number }
  | { readonly kind: 'pause' | 'winning-move' };

/**
 * Testing API: the time played in a session (`PlayClock`, RN-07) on a fake
 * clock. `given` records the earlier steps (time passing, a pause, the winning
 * move still resolving); `when` asks the Mother for a game, starts the play
 * clock, replays the steps and runs one action; `then` reads the time played.
 */
export class PlayClockTestAPI {
  private readonly clock = new FakeClock();
  private radius = 1;
  private readonly earlier: EarlierStep[] = [];

  private game: NumberGame | null = null;
  private playClock: PlayClock | null = null;
  private playedWhilePaused: number | null = null;

  // GIVEN
  /** A board of one cell: the first move wins the game. */
  givenAGameWonInOneMove(): this {
    this.radius = 0;
    return this;
  }

  givenTheyPlayedFor(ms: number): this {
    this.earlier.push({ kind: 'time', ms });
    return this;
  }

  givenTheyPaused(): this {
    this.earlier.push({ kind: 'pause' });
    return this;
  }

  /** The winning move is applied and its resolution is still on screen. */
  givenTheWinningMoveIsStillResolving(): this {
    this.earlier.push({ kind: 'winning-move' });
    return this;
  }

  givenTimePassesWhilePaused(ms: number): this {
    this.earlier.push({ kind: 'time', ms });
    return this;
  }

  // WHEN
  whenTimePasses(ms: number): this {
    this.ready();
    this.clock.advance(ms);
    return this;
  }

  whenPausingFor(ms: number): this {
    this.ready().pause();
    this.clock.advance(ms);
    this.playedWhilePaused = this.timer().elapsedMs;
    return this;
  }

  whenResumingAndPlayingFor(ms: number): this {
    this.ready().resume();
    this.clock.advance(ms);
    return this;
  }

  whenTheyWinAndTimePasses(ms: number): this {
    const game = this.ready();
    game.applyMove({ cell: cell(0, 0), value: 1 });
    game.resolutionDone();
    this.clock.advance(ms);
    return this;
  }

  // THEN
  thenThePlayedTimeIs(ms: number): this {
    expect(this.timer().elapsedMs).toBe(ms);
    return this;
  }

  thenThePlayedTimeWhilePausedWas(ms: number): this {
    expect(this.playedWhilePaused).toBe(ms);
    return this;
  }

  thenTheGameEndedWith(outcome: GameOutcome): this {
    expect(this.ready().outcome).toBe(outcome);
    return this;
  }

  thenTheStatusIs(status: GameStatus): this {
    expect(this.ready().status).toBe(status);
    return this;
  }

  // Helpers
  private ready(): NumberGame {
    if (this.game !== null) return this.game;
    const game = GameSessionMother.aNumberGame({ radius: this.radius });
    this.playClock = new PlayClock(game, this.clock);
    for (const step of this.earlier) {
      if (step.kind === 'time') this.clock.advance(step.ms);
      else if (step.kind === 'pause') game.pause();
      else game.applyMove({ cell: cell(0, 0), value: 1 });
    }
    this.game = game;
    return game;
  }

  private timer(): PlayClock {
    this.ready();
    if (this.playClock === null) {
      throw new Error('PlayClockTestAPI: the play clock did not start');
    }
    return this.playClock;
  }
}
