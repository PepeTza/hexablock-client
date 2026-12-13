import type { LeaderboardViewModel } from '@adapters/presentation/leaderboard/leaderboard-view-model';
import type { AuthSession } from '@application/ports/auth-service';

import { RecordingAuthServer } from '../account/recording-auth-server';
import { AuthSessionMother } from '../auth-session/auth-session-mother';
import { InMemoryLeaderboardServer } from '../leaderboard/in-memory-leaderboard-server';
import { LeaderboardTableMother } from '../leaderboard/leaderboard-table-mother';
import { AppAccountTestAPI, CREDENTIALS } from './app-account-test-api';

/**
 * Testing API: the leaderboard the app shows and caches (CU-14). `given`
 * records which account sees which position; `when` loads the Hexa Lines
 * table of the player and changes the account in between; `then` reads what
 * the screen got and how many times the server was asked.
 */
export class AppLeaderboardTestAPI extends AppAccountTestAPI {
  private readonly another: AuthSession = AuthSessionMother.aPlayer({
    userId: 'user-2',
    username: 'bob',
    accessToken: 'another-token',
  });
  private readonly server = new InMemoryLeaderboardServer(
    this.player.accessToken,
    'answers',
  );
  private views: LeaderboardViewModel[] = [];

  /** The player is second, the other account is far outside the top. */
  givenEachAccountHasItsOwnPosition(): this {
    this.server.holding(LeaderboardTableMother.aGlobalTable('hexa-lines'));
    this.server.holdingFor(
      this.another.accessToken,
      LeaderboardTableMother.aTableWithThePlayerOutsideTheTop('hexa-lines'),
    );
    return this;
  }

  givenThePlayerHasAPosition(): this {
    this.server.holding(LeaderboardTableMother.aGlobalTable('hexa-lines'));
    return this;
  }

  /** The table is loaded, another account logs in at once, and the table is loaded again. */
  async whenAnotherAccountLogsInWithinTheCacheInterval(): Promise<this> {
    this.wire({
      leaderboardApi: this.server,
      authSessions: this.sessionsOf(this.player),
      auth: new RecordingAuthServer(
        { status: 'authenticated', session: this.another },
        { status: 'authenticated', session: this.another },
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
      leaderboardApi: this.server,
      authSessions: this.sessionsOf(this.player),
    });
    this.views.push(await this.loadTheTable());
    await this.theApp().services.account.logout();
    this.views.push(await this.loadTheTable());
    return this;
  }

  thenTheServerWasAskedOnceForEachAccount(): this {
    expect(this.server.requestsReceived()).toBe(2);
    return this;
  }

  thenEachAccountSawItsOwnPosition(): this {
    const [first, second] = this.views;
    expect(first?.kind === 'table' && first.meLabel).toContain('#2');
    expect(second?.kind === 'table' && second.meLabel).toContain('#74');
    return this;
  }

  thenTheServerWasAskedOnlyOnce(): this {
    expect(this.server.requestsReceived()).toBe(1);
    return this;
  }

  thenAnAccountIsRequiredInsteadOfTheCachedTable(): this {
    expect(this.views.at(-1)?.kind).toBe('account-required');
    return this;
  }

  private loadTheTable(): Promise<LeaderboardViewModel> {
    return this.theApp().services.leaderboard.load({
      gameId: 'hexa-lines',
      levelId: null,
    });
  }
}
