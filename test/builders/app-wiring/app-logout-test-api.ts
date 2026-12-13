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
  private readonly progressServer = new InMemoryProgressServer(
    this.player.accessToken,
  );
  private readonly delay = new RecordingDelay();
  private readonly queued: PlayerProgress =
    PlayerProgressMother.aPlayerProgress({ gameId: 'hexa-lines' });
  private feedback: LogoutFeedback | undefined;

  givenTheServerCannotBeReached(): this {
    this.progressServer.answering('offline');
    return this;
  }

  /** The player logs out with Hexa Lines progress saved and queued on the phone. */
  async whenThePlayerLogsOutWithQueuedProgress(): Promise<this> {
    this.wire({
      authSessions: this.sessionsOf(this.player),
      progressApi: this.progressServer,
      delay: this.delay,
    });
    await this.saveAndQueueOnThePhone(this.queued);
    this.feedback = await this.theApp().services.account.logout();
    return this;
  }

  thenTheQueuedProgressReachedTheServer(): this {
    expect(this.progressServer.progressOf('hexa-lines')).toEqual(this.queued);
    return this;
  }

  async thenThePlayerIsAGuestWithNothingSavedOnThePhone(): Promise<this> {
    const feedback = this.feedback;
    expect(feedback?.status === 'done' && feedback.account.status).toBe(
      'guest',
    );
    expect(await this.savedOnThePhone('hexa-lines')).toBeNull();
    return this;
  }

  thenTheScreenAsksToConfirm(): this {
    expect(this.feedback?.status).toBe('confirm');
    return this;
  }

  /** One attempt, and no growing waits before asking. */
  thenTheServerWasTriedOnceWithoutWaiting(): this {
    expect(this.progressServer.pushesReceived()).toBe(1);
    expect(this.delay.waits()).toEqual([]);
    return this;
  }
}
