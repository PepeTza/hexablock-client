import type { AuthSession } from '@application/ports/auth-service';
import type { GameId, PlayerProgress } from '@domain/progress/player-progress';

import { RecordingAuthServer } from '../account/recording-auth-server';
import { AuthSessionMother } from '../auth-session/auth-session-mother';
import type { InMemoryAuthSessionStore } from '../fakes/in-memory-auth-session-store';
import { InMemoryProgressServer } from '../fakes/in-memory-progress-server';
import { InMemoryScoreServer } from '../fakes/in-memory-score-server';
import { PlayerProgressMother } from '../player-progress/player-progress-mother';
import { PendingScoreMother } from '../score-submission/pending-score-mother';
import { AppAccountTestAPI, CREDENTIALS } from './app-account-test-api';

/**
 * Testing API: what the app sends to the server for the account (CU-11,
 * CU-12, CU-13). `given` records what the phone holds and how the score
 * server answers; `when` plays a Hexa Lines game or opens the app, with the
 * player logged in, and waits for the server to answer what was sent;
 * `then` reads what the servers took.
 */
export class AppScoresAndSyncTestAPI extends AppAccountTestAPI {
  private scoreAnswers: ConstructorParameters<typeof InMemoryScoreServer>[1] = [
    'accepted',
  ];
  private gameQueuedBefore: GameId | undefined;
  private queuedBefore: PlayerProgress | undefined;
  private scoreQueuedBefore = false;
  private scoreServer: InMemoryScoreServer | undefined;
  private progressServer: InMemoryProgressServer | undefined;
  private renewalStore: InMemoryAuthSessionStore | undefined;
  private expectedRenewedSession: AuthSession | undefined;

  /** The score server cannot be reached the first time and takes the score the second. */
  givenTheScoreServerIsUnreachableAtFirst(): this {
    this.scoreAnswers = ['retry-later', 'accepted'];
    return this;
  }

  /** The phone saved Hexa Lines progress in an earlier launch and could not send it. */
  givenLinesProgressQueuedInAnEarlierLaunch(): this {
    this.gameQueuedBefore = 'hexa-lines';
    return this;
  }

  /** The phone kept a Hexa Lines score in the outbox from an earlier launch. */
  givenALinesScoreQueuedInAnEarlierLaunch(): this {
    this.scoreQueuedBefore = true;
    return this;
  }

  /** The player finishes a game with the server unreachable, then logs in again. */
  async whenThePlayerLogsInAgainAfterFinishingAGame(): Promise<this> {
    const scoreServer = new InMemoryScoreServer(
      this.player.accessToken,
      this.scoreAnswers,
    );
    this.scoreServer = scoreServer;
    this.wire({
      authSessions: this.sessionsOf(this.player),
      scoreApi: scoreServer,
      auth: new RecordingAuthServer(
        { status: 'authenticated', session: this.player },
        { status: 'authenticated', session: this.player },
      ),
    });
    await this.playAndFinishALinesGame();
    await this.orFailAfterAWhile(
      scoreServer.untilAnswered(1),
      'The score server never answered',
    );
    await this.theApp().services.account.login(CREDENTIALS);
    await this.orFailAfterAWhile(
      scoreServer.untilAnswered(2),
      'The score server never answered the second time',
    );
    return this;
  }

  /** The player finishes a Hexa Lines game and the app sends the progress. */
  async whenTheAccountFinishesAGame(): Promise<this> {
    const progressServer = this.aProgressServer();
    this.wire({
      authSessions: this.sessionsOf(this.player),
      progressApi: progressServer,
      scoreApi: new InMemoryScoreServer(this.player.accessToken),
    });
    await this.playAndFinishALinesGame();
    await this.orFailAfterAWhile(
      progressServer.untilPushesAnswered(1),
      'The progress server never answered the push',
    );
    return this;
  }

  /** The app opens and sends what the phone had queued. */
  async whenTheAppOpens(): Promise<this> {
    const progressServer = this.aProgressServer();
    const scoreServer = new InMemoryScoreServer(
      this.player.accessToken,
      this.scoreAnswers,
    );
    this.scoreServer = scoreServer;
    this.wire({
      authSessions: this.sessionsOf(this.player),
      progressApi: progressServer,
      scoreApi: scoreServer,
    });
    if (this.gameQueuedBefore !== undefined) {
      this.queuedBefore = PlayerProgressMother.aPlayerProgress({
        gameId: this.gameQueuedBefore,
      });
      await this.saveAndQueueOnThePhone(this.queuedBefore);
    }
    if (this.scoreQueuedBefore) {
      await this.queueScoreOnThePhone(PendingScoreMother.aScoreOfThePlayer());
    }
    this.theApp().services.onAppOpen();
    if (this.gameQueuedBefore !== undefined) {
      await this.orFailAfterAWhile(
        progressServer.untilPushesAnswered(1),
        'The progress server never answered the push',
      );
    }
    if (this.scoreQueuedBefore) {
      await this.orFailAfterAWhile(
        scoreServer.untilAnswered(1),
        'The score server never answered',
      );
    }
    return this;
  }

  /** The app opens with an active session and the auth server renews it. */
  async whenTheAppOpensWithARenewableSession(): Promise<this> {
    const renewed = AuthSessionMother.aPlayer({
      accessToken: 'renewed-token',
      expiresAt: this.player.expiresAt + 24 * 60 * 60 * 1000,
    });
    const authSessions = this.sessionsOf(this.player);
    const saved = authSessions.waitForSave();
    this.renewalStore = authSessions;
    this.expectedRenewedSession = renewed;
    this.wire({
      authSessions,
      auth: new RecordingAuthServer(
        { status: 'authenticated', session: this.player },
        { status: 'authenticated', session: this.player },
        { status: 'renewed', session: renewed },
      ),
    });
    this.theApp().services.onAppOpen();
    await this.orFailAfterAWhile(saved, 'The renewed session was never saved');
    return this;
  }

  thenTheSessionWasRenewed(): this {
    expect(this.renewalStore?.stored()).toEqual(this.expectedRenewedSession);
    return this;
  }

  /** The score went to the server twice with the same session id, and the second time it was taken. */
  thenTheQueuedScoreWasTakenOnTheSecondTry(): this {
    expect(this.theScoreServer().acceptedSessionIds()).toEqual(['score-1']);
    return this;
  }

  thenTheQueuedScoreWasSubmitted(): this {
    expect(this.theScoreServer().acceptedSessionIds()).toEqual([
      PendingScoreMother.aScoreOfThePlayer().sessionId,
    ]);
    return this;
  }

  thenTheServerHoldsTheProgressOfTheGame(): this {
    expect(this.theProgressServer().progressOf('hexa-lines')).not.toBeNull();
    return this;
  }

  thenTheServerHoldsTheQueuedProgress(): this {
    expect(this.theProgressServer().progressOf('hexa-lines')).toEqual(
      this.queuedBefore,
    );
    return this;
  }

  private aProgressServer(): InMemoryProgressServer {
    this.progressServer = new InMemoryProgressServer(this.player.accessToken);
    return this.progressServer;
  }

  private theScoreServer(): InMemoryScoreServer {
    if (this.scoreServer === undefined) {
      throw new Error(`${this.constructor.name}: call a when…() method first`);
    }
    return this.scoreServer;
  }

  private theProgressServer(): InMemoryProgressServer {
    if (this.progressServer === undefined) {
      throw new Error(`${this.constructor.name}: call a when…() method first`);
    }
    return this.progressServer;
  }

  private async playAndFinishALinesGame(): Promise<void> {
    const game = await this.startLinesGame();
    this.playLinesUntilNoPieceFits(game);
    await this.resultOf(game);
  }
}
