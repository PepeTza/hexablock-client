import type { IIdGenerator } from '@application/ports/id-generator';
import type { PendingScore } from '@application/ports/pending-score-store';
import type {
  IScoreApi,
  ScoreSubmissionResult,
} from '@application/ports/score-api';
import type { FinishedGameSummary } from '@domain/progress/progress-model';

import { NOW } from './auth-test-builder';

/** Object Mother / Test Doubles for the score outbox (CU-13). */

export function aFinishedGame(
  overrides: Partial<FinishedGameSummary> = {},
): FinishedGameSummary {
  return {
    gameId: 'hexa-lines',
    levelId: null,
    reason: 'defeat',
    score: 1200,
    moveCount: 30,
    durationMs: 90000,
    seed: 7,
    ...overrides,
  };
}

export function aPendingScore(
  overrides: Partial<PendingScore> = {},
): PendingScore {
  return {
    sessionId: 'score-1',
    userId: 'user-1',
    gameId: 'hexa-lines',
    levelId: null,
    score: 1200,
    seed: 7,
    moveCount: 30,
    durationMs: 90000,
    finishedAt: NOW,
    ...overrides,
  };
}

/** Answers with the scripted results in order (then the last one) and records each call. */
export class FakeScoreApi implements IScoreApi {
  readonly calls: { score: PendingScore; accessToken: string }[] = [];
  private readonly waiters: { count: number; resolve: () => void }[] = [];

  constructor(
    private readonly results: readonly ScoreSubmissionResult[] = ['accepted'],
  ) {}

  submit(
    score: PendingScore,
    accessToken: string,
  ): Promise<ScoreSubmissionResult> {
    this.calls.push({ score, accessToken });
    for (const waiter of this.waiters)
      if (this.calls.length >= waiter.count) waiter.resolve();
    const index = Math.min(this.calls.length, this.results.length) - 1;
    return Promise.resolve(this.results[index] ?? 'accepted');
  }

  /** Resolves once the API has received `count` calls, without timers. */
  waitForCalls(count: number): Promise<void> {
    if (this.calls.length >= count) return Promise.resolve();
    return new Promise((resolve) => this.waiters.push({ count, resolve }));
  }
}

/** Fixed, predictable ids: `score-1`, `score-2`... */
export class FakeIdGenerator implements IIdGenerator {
  private count = 0;

  next(): string {
    this.count += 1;
    return `score-${this.count}`;
  }
}
