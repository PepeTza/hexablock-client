import { InMemoryPendingScoreStore } from '@adapters/persistence/in-memory-pending-score-store';
import type { Either } from '@application/common/either';
import {
  type LogoutResult,
  LogoutUseCase,
} from '@application/use-cases/logout';
import { SubmitPendingScoresUseCase } from '@application/use-cases/submit-pending-scores';
import { SyncProgressUseCase } from '@application/use-cases/sync-progress';
import type { AsyncCommandService } from '@application/use-cases/use-case';

import { AuthSessionMother, NOW } from '../auth-session/auth-session-mother';
import { InMemoryAuthSessionStore } from '../fakes/in-memory-auth-session-store';
import { InMemoryPendingProgressSyncs } from '../fakes/in-memory-pending-progress-syncs';
import { InMemoryProgressRepository } from '../fakes/in-memory-progress-repository';
import { InMemoryProgressServer } from '../fakes/in-memory-progress-server';
import { InMemoryScoreServer } from '../fakes/in-memory-score-server';
import { RecordingLogger } from '../fakes/recording-logger';
import { ScriptedAsyncCommandService } from '../fakes/scripted-command-service';
import { PlayerProgressMother } from '../player-progress/player-progress-mother';
import { PendingScoreMother } from '../score-submission/pending-score-mother';

type Owner = 'player' | 'another-account';

/** How sending what is queued breaks, instead of reaching the server. */
export type SendFailure = 'returns-an-error' | 'throws';

/**
 * Testing API: an account logs out (CU-11, RN-42). The real score submission
 * and progress sync run against the server fakes, so `given` records what
 * the phone keeps and whether the server answers, not how logging out is
 * wired. `then` reads the session store, the two outboxes, the saved
 * progress and the servers.
 */
export class LogoutTestAPI {
  private guest = false;
  private online = true;
  private sendFailure: SendFailure | null = null;
  private readonly queuedScores: Owner[] = [];
  private queuedProgress = false;
  private savedProgress = false;
  private readonly eraseError = new Error('disk full');
  private failErasing = false;
  private readonly account = AuthSessionMother.aPlayer();
  private readonly sessions = new InMemoryAuthSessionStore(this.account);
  private readonly scores = new InMemoryPendingScoreStore();
  private readonly syncs = new InMemoryPendingProgressSyncs();
  private readonly progress = new InMemoryProgressRepository();
  private scoreServer = new InMemoryScoreServer(this.account.accessToken);
  private readonly progressServer = new InMemoryProgressServer(
    this.account.accessToken,
  );
  private outcome: Either<Error, LogoutResult> | undefined;
  private failure: unknown;

  givenAGuest(): this {
    this.guest = true;
    return this;
  }

  /** The server cannot be reached: every send is answered "try later". */
  givenTheServerIsOffline(): this {
    this.online = false;
    return this;
  }

  givenSendingWhatIsQueued(failure: SendFailure): this {
    this.sendFailure = failure;
    return this;
  }

  /** Erasing the account's data on the phone fails (a full disk). */
  givenErasingFails(): this {
    this.failErasing = true;
    return this;
  }

  givenAQueuedScoreOfThePlayer(): this {
    this.queuedScores.push('player');
    return this;
  }

  givenAQueuedScoreOfAnotherAccount(): this {
    this.queuedScores.push('another-account');
    return this;
  }

  /** Hexa Lines progress saved on the phone and waiting to be synced. */
  givenQueuedProgress(): this {
    this.queuedProgress = true;
    this.savedProgress = true;
    return this;
  }

  /** Hexa Lines progress saved on the phone and already synced. */
  givenSavedProgress(): this {
    this.savedProgress = true;
    return this;
  }

  /** The first attempt: the player has not seen the data-loss warning. */
  whenThePlayerLogsOut(): Promise<this> {
    return this.logOut(false);
  }

  /** The player accepted losing what could not be sent (CU-11 A3). */
  whenThePlayerConfirmsTheLogOut(): Promise<this> {
    return this.logOut(true);
  }

  thenThePlayerIsLoggedOut(): this {
    expect(this.theResult()).toEqual({ status: 'logged-out' });
    expect(this.sessions.stored()).toBeNull();
    return this;
  }

  /** Nothing was deleted: the player is warned about `unsent` items. */
  thenConfirmationIsAskedFor(unsent: number): this {
    expect(this.theResult()).toEqual({
      status: 'confirmation-required',
      unsent,
    });
    expect(this.sessions.stored()).toEqual(this.account);
    return this;
  }

  thenTheQueuedDataReachedTheServer(): this {
    this.theResult();
    expect(this.scoreServer.acceptedSessionIds()).toEqual([
      PendingScoreMother.aScoreOfThePlayer().sessionId,
    ]);
    expect(this.progressServer.progressOf('hexa-lines')).toEqual(
      linesProgress(),
    );
    return this;
  }

  thenNothingWasSent(): this {
    this.theResult();
    expect(this.scoreServer.acceptedSessionIds()).toEqual([]);
    expect(this.progressServer.pushesReceived()).toBe(0);
    return this;
  }

  async thenNothingOfTheAccountIsLeft(): Promise<this> {
    this.theResult();
    expect(await this.scores.list()).toEqual([]);
    expect(this.syncs.entries()).toEqual([]);
    expect(await this.progress.findByGame('hexa-lines')).toBeNull();
    return this;
  }

  /** Every queued score and progress is still on the phone. */
  async thenEverythingIsKept(): Promise<this> {
    this.theResult();
    expect(await this.scores.list()).toEqual(this.queuedScores.map(scoreOf));
    expect(this.syncs.entries()).toHaveLength(this.queuedProgress ? 1 : 0);
    expect(await this.progress.findByGame('hexa-lines')).toEqual(
      linesProgress(),
    );
    return this;
  }

  async thenOnlyTheScoreOfAnotherAccountIsLeft(): Promise<this> {
    this.theResult();
    expect(await this.scores.list()).toEqual([
      PendingScoreMother.aScoreOfAnotherAccount(),
    ]);
    return this;
  }

  async thenTheSavedProgressIsKept(): Promise<this> {
    this.theResult();
    expect(await this.progress.findByGame('hexa-lines')).toEqual(
      linesProgress(),
    );
    return this;
  }

  /** The erase failure reaches the caller and the player stays logged in. */
  thenItFailsKeepingTheSession(): this {
    expect(this.failure).toBe(this.eraseError);
    expect(this.sessions.stored()).toEqual(this.account);
    return this;
  }

  private async logOut(confirmDataLoss: boolean): Promise<this> {
    await this.prepare();
    try {
      this.outcome = await this.theUseCase().execute({ confirmDataLoss });
    } catch (error: unknown) {
      this.failure = error;
    }
    return this;
  }

  private async prepare(): Promise<void> {
    if (this.guest) await this.sessions.clear();
    for (const owner of this.queuedScores)
      await this.scores.add(scoreOf(owner));
    if (this.savedProgress) this.progress.holding(linesProgress());
    if (this.queuedProgress)
      await this.syncs.add({
        userId: this.account.userId,
        gameId: 'hexa-lines',
      });
    if (this.failErasing) this.progress.failErasingWith(this.eraseError);
    if (this.online) return;
    this.scoreServer = new InMemoryScoreServer(this.account.accessToken, [
      'retry-later',
    ]);
    this.progressServer.answering('offline');
  }

  private theUseCase(): LogoutUseCase {
    return new LogoutUseCase({
      sessions: this.sessions,
      sendQueued: this.theSenders(),
      localData: [this.scores, this.syncs, this.progress],
    });
  }

  private theSenders(): AsyncCommandService<void, unknown>[] {
    if (this.sendFailure === 'returns-an-error')
      return [
        new ScriptedAsyncCommandService({
          kind: 'fails',
          error: new Error('server exploded'),
        }),
      ];
    if (this.sendFailure === 'throws')
      return [
        new ScriptedAsyncCommandService({
          kind: 'throws',
          thrown: new Error('server exploded'),
        }),
      ];
    const shared = {
      sessions: this.sessions,
      clock: { now: () => NOW },
      logger: new RecordingLogger(),
    };
    return [
      new SubmitPendingScoresUseCase({
        ...shared,
        pending: this.scores,
        api: this.scoreServer,
      }),
      new SyncProgressUseCase({
        ...shared,
        pending: this.syncs,
        progress: this.progress,
        api: this.progressServer,
      }),
    ];
  }

  private theResult(): LogoutResult {
    if (this.outcome === undefined) {
      throw new Error('LogoutTestAPI: the log out failed or never ran');
    }
    return this.outcome.fold(
      (error) => {
        throw error;
      },
      (result) => result,
    );
  }
}

function scoreOf(owner: Owner) {
  return owner === 'player'
    ? PendingScoreMother.aScoreOfThePlayer()
    : PendingScoreMother.aScoreOfAnotherAccount();
}

function linesProgress() {
  return PlayerProgressMother.aPlayerProgress({ gameId: 'hexa-lines' });
}
