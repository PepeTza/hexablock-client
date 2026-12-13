import type { AppServices } from '@frameworks/composition-root';
import type { PlayerProgress } from '@domain/progress/player-progress';

import { InMemoryProgressServer } from '../fakes/in-memory-progress-server';
import { PlayerProgressMother } from '../player-progress/player-progress-mother';
import { RecordingDelay } from '../retry/recording-delay';
import { AppAccountTestAPI } from './app-account-test-api';

type LogoutFeedback = Awaited<ReturnType<AppServices['account']['logout']>>;

/**
 * Testing API: the player logs out of the app with progress waiting to be
 * sent (CU-11, RN-42). `given` records whether the server can be reached;
 * `when` saves and queues Hexa Lines progress on the real SQLite database
 * and logs out through the account screen's service; `then` reads what the
 * server took, what the phone kept and what the screen was told.
 */
export class AppLogoutTestAPI extends AppAccountTestAPI {
  private serverIsOffline = false;
  private progressServer: InMemoryProgressServer | undefined;
  private delay: RecordingDelay | undefined;
  private queued: PlayerProgress | undefined;
  private feedback: LogoutFeedback | undefined;

  givenTheServerCannotBeReached(): this {
    this.serverIsOffline = true;
    return this;
  }

  /** The player logs out with Hexa Lines progress saved and queued on the phone. */
  async whenThePlayerLogsOutWithQueuedProgress(): Promise<this> {
    const progressServer = new InMemoryProgressServer(this.player.accessToken);
    if (this.serverIsOffline) progressServer.answering('offline');
    const delay = new RecordingDelay();
    const queued = PlayerProgressMother.aPlayerProgress({
      gameId: 'hexa-lines',
    });
    this.progressServer = progressServer;
    this.delay = delay;
    this.queued = queued;
    this.wire({
      authSessions: this.sessionsOf(this.player),
      progressApi: progressServer,
      delay,
    });
    await this.saveAndQueueOnThePhone(queued);
    this.feedback = await this.theApp().services.account.logout();
    return this;
  }

  thenTheQueuedProgressReachedTheServer(): this {
    expect(this.theProgressServer().progressOf('hexa-lines')).toEqual(
      this.queued,
    );
    return this;
  }

  async thenThePlayerIsAGuestWithNothingSavedOnThePhone(): Promise<this> {
    this.theApp();
    const feedback = this.feedback;
    expect(feedback?.status === 'done' && feedback.account.status).toBe(
      'guest',
    );
    expect(await this.savedOnThePhone('hexa-lines')).toBeNull();
    return this;
  }

  thenTheScreenAsksToConfirm(): this {
    this.theApp();
    expect(this.feedback?.status).toBe('confirm');
    return this;
  }

  /** One attempt, and no growing waits before asking. */
  thenTheServerWasTriedOnceWithoutWaiting(): this {
    expect(this.theProgressServer().pushesReceived()).toBe(1);
    expect(this.delay?.waits()).toEqual([]);
    return this;
  }

  private theProgressServer(): InMemoryProgressServer {
    this.theApp();
    if (this.progressServer === undefined) {
      throw new Error('No progress server was built');
    }
    return this.progressServer;
  }
}
