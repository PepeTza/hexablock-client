import type { LeaderboardViewModel } from '@adapters/presentation/leaderboard/leaderboard-view-model';
import type { AuthSession } from '@application/ports/auth-service';

import { RecordingAuthServer } from '../account/recording-auth-server';
import { AuthSessionMother } from '../auth-session/auth-session-mother';
import { InMemoryScoreServer } from '../fakes/in-memory-score-server';
import { InMemoryLeaderboardServer } from '../leaderboard/in-memory-leaderboard-server';
import {
  LeaderboardTableMother,
  PLAYER_RANK,
  PLAYER_RANK_OUTSIDE_THE_TOP,
} from '../leaderboard/leaderboard-table-mother';
import { AppAccountTestAPI, CREDENTIALS } from './app-account-test-api';
import { PendingScoreMother } from '../score-submission/pending-score-mother';

/**
 * Testing API: the leaderboard the app shows and caches (CU-14). `given`
 * records which account sees which position; `when` loads the Hexa Lines
 * table of the player and changes the account in between; `then` reads what
 * the screen got and how many times the server was asked.
 */
export class AppLeaderboardTestAPI extends AppAccountTestAPI {
  private playerHasAPosition = false;
  private eachAccountHasItsOwn = false;
  private server: InMemoryLeaderboardServer | undefined;
  private views: LeaderboardViewModel[] = [];

  /** The player is second, the other account is far outside the top. */
  givenEachAccountHasItsOwnPosition(): this {
    this.eachAccountHasItsOwn = true;
    return this;
  }

  givenThePlayerHasAPosition(): this {
    this.playerHasAPosition = true;
    return this;
  }

  async whenAnAcceptedScoreIsFollowedByReopeningTheTable(): Promise<this> {
    const scoreServer = new InMemoryScoreServer(this.player.accessToken);
    this.wire({
      leaderboardApi: this.aServer(),
      authSessions: this.sessionsOf(this.player),
      scoreApi: scoreServer,
    });
    await this.loadTheTable();
    await this.queueScoreOnThePhone(PendingScoreMother.aScoreOfThePlayer());
    this.theApp().services.onAppOpen();
    await this.orFailAfterAWhile(
      scoreServer.untilAnswered(1),
      'The score server never answered',
    );
    this.views.push(await this.loadTheTable());
    return this;
  }

  thenTheTableWasFetchedAgain(): this {
    expect(this.theServer().requestsReceived()).toBe(2);
    expect(this.views.at(-1)?.kind).toBe('table');
    return this;
  }

  /** The table is loaded, another account logs in at once, and the table is loaded again. */
  async whenAnotherAccountLogsInWithinTheCacheInterval(): Promise<this> {
    const another = AuthSessionMother.aPlayer({
      userId: 'user-2',
      username: 'bob',
      accessToken: 'another-token',
    });
    this.wire({
      leaderboardApi: this.aServer(another),
      authSessions: this.sessionsOf(this.player),
      auth: new RecordingAuthServer(
        { status: 'authenticated', session: another },
        { status: 'authenticated', session: another },
      ),
    });
    const { services } = this.theApp();
    this.views.push(await this.loadTheTable());
    await services.account.login(CREDENTIALS);
    this.views.push(await this.loadTheTable());
    return this;
  }

  /** The table is loaded, the player logs out, and the table is loaded again. */
  async whenThePlayerLogsOutAfterLoadingTheTable(): Promise<this> {
    this.wire({
      leaderboardApi: this.aServer(),
      authSessions: this.sessionsOf(this.player),
    });
    this.views.push(await this.loadTheTable());
    await this.theApp().services.account.logout();
    this.views.push(await this.loadTheTable());
    return this;
  }

  thenTheServerWasAskedOnceForEachAccount(): this {
    expect(this.theServer().requestsReceived()).toBe(2);
    return this;
  }

  thenEachAccountSawItsOwnPosition(): this {
    this.theApp();
    const [first, second] = this.views;
    expect(first?.kind === 'table' && first.meLabel).toContain(
      `#${PLAYER_RANK}`,
    );
    expect(second?.kind === 'table' && second.meLabel).toContain(
      `#${PLAYER_RANK_OUTSIDE_THE_TOP}`,
    );
    return this;
  }

  thenTheServerWasAskedOnlyOnce(): this {
    expect(this.theServer().requestsReceived()).toBe(1);
    return this;
  }

  thenAnAccountIsRequiredInsteadOfTheCachedTable(): this {
    this.theApp();
    expect(this.views.at(-1)?.kind).toBe('account-required');
    return this;
  }

  /** The leaderboard server, holding what the givens said, with `another` as the second account. */
  private aServer(another?: AuthSession): InMemoryLeaderboardServer {
    const server = new InMemoryLeaderboardServer(
      this.player.accessToken,
      'answers',
    );
    if (this.eachAccountHasItsOwn || this.playerHasAPosition) {
      server.holding(LeaderboardTableMother.aGlobalTable('hexa-lines'));
    }
    if (this.eachAccountHasItsOwn && another !== undefined) {
      server.holdingFor(
        another.accessToken,
        LeaderboardTableMother.aTableWithThePlayerOutsideTheTop('hexa-lines'),
      );
    }
    this.server = server;
    return server;
  }

  private theServer(): InMemoryLeaderboardServer {
    this.theApp();
    if (this.server === undefined) throw new Error('No server was built');
    return this.server;
  }

  private loadTheTable(): Promise<LeaderboardViewModel> {
    return this.theApp().services.leaderboard.load({
      gameId: 'hexa-lines',
      levelId: null,
    });
  }
}
