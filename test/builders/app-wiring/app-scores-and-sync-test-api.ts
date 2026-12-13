import type { PlayerProgress } from '@domain/progress/player-progress';

import { RecordingAuthServer } from '../account/recording-auth-server';
import { InMemoryProgressServer } from '../fakes/in-memory-progress-server';
import { InMemoryScoreServer } from '../fakes/in-memory-score-server';
import { PlayerProgressMother } from '../player-progress/player-progress-mother';
import { AppAccountTestAPI, CREDENTIALS } from './app-account-test-api';

/**
 * Testing API: what the app sends to the server for the account (CU-11,
 * CU-12, CU-13). `given` records what the phone holds and how the score
 * server answers; `when` plays a Hexa Lines game or opens the app, with the
 * player logged in, and waits for the server to answer what was sent;
 * `then` reads what the servers took.
 */
export class AppScoresAndSyncTestAPI extends AppAccountTestAPI {
  private readonly progressServer = new InMemoryProgressServer(
    this.player.accessToken,
  );
  private scoreAnswers: ConstructorParameters<typeof InMemoryScoreServer>[1] = [
    'accepted',
  ];
  private queuedBefore: PlayerProgress | undefined;
  private scoreServer = new InMemoryScoreServer(this.player.accessToken);

  /** The score server cannot be reached the first time and takes the score the second. */
  givenTheScoreServerIsUnreachableAtFirst(): this {
    this.scoreAnswers = ['retry-later', 'accepted'];
    return this;
  }

  /** The phone saved Hexa Lines progress in an earlier launch and could not send it. */
  givenLinesProgressQueuedInAnEarlierLaunch(): this {
    this.queuedBefore = PlayerProgressMother.aPlayerProgress({
      gameId: 'hexa-lines',
    });
    return this;
  }

  /** The player finishes a game with the server unreachable, then logs in again. */
  async whenThePlayerLogsInAgainAfterFinishingAGame(): Promise<this> {
    this.scoreServer = new InMemoryScoreServer(
      this.player.accessToken,
      this.scoreAnswers,
    );
    this.wire({
      authSessions: this.sessionsOf(this.player),
      scoreApi: this.scoreServer,
      auth: new RecordingAuthServer(
        { status: 'authenticated', session: this.player },
        { status: 'authenticated', session: this.player },
      ),
    });
    await this.playAndFinishALinesGame();
    await this.scoreServer.untilAnswered(1);
    await this.theApp().services.account.login(CREDENTIALS);
    await this.scoreServer.untilAnswered(2);
    return this;
  }

  /** The player finishes a Hexa Lines game and the app sends the progress. */
  async whenTheAccountFinishesAGame(): Promise<this> {
    this.wire({
      authSessions: this.sessionsOf(this.player),
      progressApi: this.progressServer,
      scoreApi: new InMemoryScoreServer(this.player.accessToken),
    });
    await this.playAndFinishALinesGame();
    await this.progressServer.untilPushesAnswered(1);
    return this;
  }

  /** The app opens and sends what the phone had queued. */
  async whenTheAppOpens(): Promise<this> {
    this.wire({
      authSessions: this.sessionsOf(this.player),
      progressApi: this.progressServer,
    });
    if (this.queuedBefore !== undefined) {
      await this.saveAndQueueOnThePhone(this.queuedBefore);
    }
    this.theApp().services.onAppOpen();
    await this.progressServer.untilPushesAnswered(1);
    return this;
  }

  /** The score went to the server twice with the same session id, and the second time it was taken. */
  thenTheQueuedScoreWasTakenOnTheSecondTry(): this {
    expect(this.scoreServer.acceptedSessionIds()).toEqual(['score-1']);
    return this;
  }

  thenTheServerHoldsTheProgressOfTheGame(): this {
    expect(this.progressServer.progressOf('hexa-lines')).not.toBeNull();
    return this;
  }

  thenTheServerHoldsTheQueuedProgress(): this {
    expect(this.progressServer.progressOf('hexa-lines')).toEqual(
      this.queuedBefore,
    );
    return this;
  }

  private async playAndFinishALinesGame(): Promise<void> {
    const game = this.startLinesGame();
    this.playLinesUntilNoPieceFits(game);
    const finishing = game.finishIfOver();
    if (finishing === null) throw new Error('The game is not over');
    await finishing;
  }
}
