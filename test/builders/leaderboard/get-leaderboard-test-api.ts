import type { Either } from '@application/common/either';
import {
  GetLeaderboardUseCase,
  type LeaderboardResult,
} from '@application/use-cases/get-leaderboard';
import type { GameId } from '@domain/progress/player-progress';

import { AuthSessionMother, NOW } from '../auth-session/auth-session-mother';
import {
  type SessionState,
  storedSessionFor,
} from '../auth-session/session-state';
import { InMemoryAuthSessionStore } from '../fakes/in-memory-auth-session-store';
import {
  InMemoryLeaderboardServer,
  type LeaderboardServerMood,
} from './in-memory-leaderboard-server';
import { LeaderboardTableMother } from './leaderboard-table-mother';

interface Opened {
  readonly gameId: GameId;
  readonly levelId: string | null;
}

/**
 * Testing API: the player opens a leaderboard (CU-14). `given` records the
 * tables the server has, how it answers and the session; `when` runs
 * `GetLeaderboardUseCase` with the server fake; `then` checks what the player
 * gets.
 */
export class GetLeaderboardTestAPI {
  private readonly tables: Opened[] = [];
  private mood: LeaderboardServerMood = 'answers';
  private session: SessionState = 'active';
  private opened: Opened | undefined;
  private outcome: Either<Error, LeaderboardResult> | undefined;

  givenTheServerHasTheTable(
    gameId: GameId,
    levelId: string | null = null,
  ): this {
    this.tables.push({ gameId, levelId });
    return this;
  }

  givenTheServerRejectsTheToken(): this {
    this.mood = 'rejects-token';
    return this;
  }

  givenTheServerIsOffline(): this {
    this.mood = 'offline';
    return this;
  }

  givenTheSessionIs(state: Exclude<SessionState, 'active'>): this {
    this.session = state;
    return this;
  }

  async whenThePlayerOpensTheLeaderboard(
    gameId: GameId,
    levelId: string | null = null,
  ): Promise<this> {
    const account = AuthSessionMother.aPlayer();
    const server = new InMemoryLeaderboardServer(
      account.accessToken,
      this.mood,
    );
    for (const table of this.tables) server.holding(tableOf(table));
    this.opened = { gameId, levelId };
    this.outcome = await new GetLeaderboardUseCase({
      api: server,
      sessions: new InMemoryAuthSessionStore(storedSessionFor(this.session)),
      clock: { now: () => NOW },
    }).execute({ gameId, levelId });
    return this;
  }

  /** The table opened, with the player's username to highlight their row. */
  thenTheTableIsShownWithTheUsername(): this {
    expect(this.theResult()).toEqual({
      status: 'ok',
      table: tableOf(this.theOpened()),
      username: AuthSessionMother.aPlayer().username,
    });
    return this;
  }

  thenThePlayerIsTreatedAsAGuest(): this {
    expect(this.theResult()).toEqual({ status: 'guest' });
    return this;
  }

  thenThePlayerIsAskedToLogInAgain(): this {
    expect(this.theResult()).toEqual({ status: 'session-expired' });
    return this;
  }

  thenItIsReportedOffline(): this {
    expect(this.theResult()).toEqual({ status: 'offline' });
    return this;
  }

  thenItIsReportedNotFound(): this {
    expect(this.theResult()).toEqual({ status: 'not-found' });
    return this;
  }

  private theResult(): LeaderboardResult {
    if (this.outcome === undefined) {
      throw new Error(
        'GetLeaderboardTestAPI: call whenThePlayerOpensTheLeaderboard()',
      );
    }
    return this.outcome.fold(
      (error) => {
        throw error;
      },
      (result) => result,
    );
  }

  private theOpened(): Opened {
    this.theResult();
    if (this.opened === undefined) {
      throw new Error('GetLeaderboardTestAPI: nothing was opened');
    }
    return this.opened;
  }
}

function tableOf({ gameId, levelId }: Opened) {
  return levelId === null
    ? LeaderboardTableMother.aGlobalTable(gameId)
    : LeaderboardTableMother.aLevelTable(gameId, levelId);
}
