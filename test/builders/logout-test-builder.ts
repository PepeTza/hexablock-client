import { InMemoryPendingScoreStore } from '@adapters/persistence/in-memory-pending-score-store';
import type { IAccountLocalData } from '@application/ports/account-local-data';
import type { AuthSession } from '@application/ports/auth-service';
import type { PendingScore } from '@application/ports/pending-score-store';
import type { ScoreSubmissionResult } from '@application/ports/score-api';
import { LogoutUseCase } from '@application/use-cases/logout';
import { SubmitPendingScoresUseCase } from '@application/use-cases/submit-pending-scores';
import { SyncProgressUseCase } from '@application/use-cases/sync-progress';

import { aSession, FakeAuthSessionStore, NOW } from './auth-test-builder';
import {
  FakePendingProgressSyncStore,
  FakeProgressApi,
} from './progress-sync-test-builder';
import { aPendingScore, FakeScoreApi } from './score-test-builder';
import { FakeLogger, FakeProgressRepository } from './use-case-test-builder';

/**
 * Builder: a phone where an account is about to log out (CU-11, RN-42), as
 * the account presenter tests still use it. The use case tests moved to
 * `account/LogoutTestAPI`; the adapters migration (#281) removes this file.
 */
export class LogoutScenarioBuilder {
  private readonly session: AuthSession = aSession();
  private online = true;
  private failingErase = false;
  private readonly scores: PendingScore[] = [];

  /** The server cannot be reached: every send answers "try later". */
  offline(): this {
    this.online = false;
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

  async build() {
    const sessions = new FakeAuthSessionStore(this.session);
    const scores = new InMemoryPendingScoreStore();
    for (const score of this.scores) await scores.add(score);
    const syncs = new FakePendingProgressSyncStore();
    const progress = new FakeProgressRepository([]);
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
    const sendQueued = [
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

/** A store of account data whose erase fails. */
class FailingErase implements IAccountLocalData {
  countUnsent(): Promise<number> {
    return Promise.resolve(0);
  }

  erase(): Promise<void> {
    return Promise.reject(new Error('disk full'));
  }
}
