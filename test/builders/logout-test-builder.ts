import { InMemoryPendingScoreStore } from '@adapters/persistence/in-memory-pending-score-store';
import { Either } from '@application/common/either';
import type { IAccountLocalData } from '@application/ports/account-local-data';
import type { AuthSession } from '@application/ports/auth-service';
import type { PendingScore } from '@application/ports/pending-score-store';
import type { ScoreSubmissionResult } from '@application/ports/score-api';
import { LogoutUseCase } from '@application/use-cases/logout';
import { SubmitPendingScoresUseCase } from '@application/use-cases/submit-pending-scores';
import { SyncProgressUseCase } from '@application/use-cases/sync-progress';
import type { AsyncCommandService } from '@application/use-cases/use-case';
import type { PlayerProgress } from '@domain/progress/player-progress';

import { aSession, FakeAuthSessionStore, NOW } from './auth-test-builder';
import {
  aLinesProgress,
  FakePendingProgressSyncStore,
  FakeProgressApi,
} from './progress-sync-test-builder';
import { aPendingScore, FakeScoreApi } from './score-test-builder';
import { FakeLogger, FakeProgressRepository } from './use-case-test-builder';

/**
 * Builder: a phone where an account is about to log out (CU-11, RN-42). The
 * real sync and score submission run against fake ports, so tests describe
 * what the player has and whether the server answers, not how logging out is
 * wired.
 */
export class LogoutScenarioBuilder {
  private session: AuthSession | null = aSession();
  private online = true;
  private failingSend = false;
  private failingErase = false;
  private readonly scores: PendingScore[] = [];
  private readonly progress: PlayerProgress[] = [];
  private readonly queuedProgress: { userId: string; gameId: string }[] = [];

  /** The phone has no session (a guest). */
  asGuest(): this {
    this.session = null;
    return this;
  }

  /** The server cannot be reached: every send answers "try later". */
  offline(): this {
    this.online = false;
    return this;
  }

  /** Sending what is queued fails with an unexpected error. */
  withFailingSend(): this {
    this.failingSend = true;
    return this;
  }

  /** Erasing the account's data on the phone fails (a full disk). */
  withFailingErase(): this {
    this.failingErase = true;
    return this;
  }

  /** A finished game of `userId` (the logged-in account by default) waits to be sent. */
  withQueuedScore(overrides: Partial<PendingScore> = {}): this {
    this.scores.push(aPendingScore(overrides));
    return this;
  }

  /** Hexa Lines progress saved on the phone and queued for `userId`. */
  withQueuedProgress(userId = aSession().userId): this {
    this.progress.push(aLinesProgress());
    this.queuedProgress.push({ userId, gameId: 'hexa-lines' });
    return this;
  }

  /** Hexa Lines progress saved on the phone, already synced. */
  withSavedProgress(): this {
    this.progress.push(aLinesProgress());
    return this;
  }

  async build() {
    const sessions = new FakeAuthSessionStore(this.session);
    const scores = new InMemoryPendingScoreStore();
    for (const score of this.scores) await scores.add(score);
    const syncs = new FakePendingProgressSyncStore();
    for (const entry of this.queuedProgress) await syncs.add(entry);
    const progress = new FakeProgressRepository(this.progress);
    const scoreApi = new FakeScoreApi([
      this.online
        ? 'accepted'
        : ('retry-later' satisfies ScoreSubmissionResult),
    ]);
    const progressApi = new FakeProgressApi();
    if (!this.online)
      progressApi.pushAnswer = () => ({ status: 'retry-later' });
    const clock = { now: () => NOW };
    const logger = new FakeLogger();
    const sendQueued: AsyncCommandService<void, unknown>[] = this.failingSend
      ? [new FailingSend()]
      : [
          new SubmitPendingScoresUseCase({
            pending: scores,
            api: scoreApi,
            sessions,
            clock,
            logger,
          }),
          new SyncProgressUseCase({
            pending: syncs,
            progress,
            api: progressApi,
            sessions,
            clock,
            logger,
          }),
        ];
    const logout = new LogoutUseCase({
      sessions,
      sendQueued,
      localData: this.failingErase
        ? [scores, syncs, new FailingErase()]
        : [scores, syncs, progress],
    });
    return { logout, sessions, scores, syncs, progress, scoreApi, progressApi };
  }
}

export function aLogoutScenario(): LogoutScenarioBuilder {
  return new LogoutScenarioBuilder();
}

/** A sender whose aspects turned an unexpected failure into `Left`. */
class FailingSend implements AsyncCommandService<void, unknown> {
  execute(): Promise<Either<Error, unknown>> {
    return Promise.resolve(Either.left(new Error('server exploded')));
  }
}

/** A store of account data whose erase fails. */
class FailingErase implements IAccountLocalData {
  countUnsent(): Promise<number> {
    return Promise.resolve(0);
  }

  erase(): Promise<void> {
    return Promise.reject(new Error('disk full'));
  }
}
