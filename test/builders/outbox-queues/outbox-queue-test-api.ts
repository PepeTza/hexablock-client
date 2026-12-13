import { InMemoryPendingScoreStore } from '@adapters/persistence/in-memory-pending-score-store';
import { ProgressSyncQueue } from '@adapters/queue/progress-sync-queue';
import { ScoreSubmissionQueue } from '@adapters/queue/score-submission-queue';
import type { PendingScore } from '@application/ports/pending-score-store';
import type { GameId } from '@domain/progress/player-progress';

import { AuthSessionMother, NOW } from '../auth-session/auth-session-mother';
import { InMemoryPendingProgressSyncs } from '../fakes/in-memory-pending-progress-syncs';
import {
  RecordingSubmission,
  type SubmissionEnd,
} from '../fakes/recording-submission';
import { RecordingSync } from '../fakes/recording-sync';
import { SequentialIdGenerator } from '../fakes/sequential-id-generator';
import { FinishedGameMother } from '../finish-game/finished-game-mother';

/**
 * Testing API: the score outbox when a game finishes (CU-07 step 4, CU-13).
 * `given` records how the submission ends; `when` enqueues finished games
 * from `FinishedGameMother` in a `ScoreSubmissionQueue` with sequential ids
 * and the clock at `NOW`; `then` checks the outbox and the submissions started.
 */
export class ScoreSubmissionQueueTestAPI {
  private end: SubmissionEnd = 'finishes';
  private readonly pending = new InMemoryPendingScoreStore();
  private submission: RecordingSubmission | undefined;
  private enqueued = false;
  private failure: unknown;

  /** The submission it starts never finishes, like a server that hangs. */
  givenTheSubmissionHangs(): this {
    this.end = 'hangs';
    return this;
  }

  givenTheSubmissionThrows(): this {
    this.end = 'throws';
    return this;
  }

  async whenGamesFinish(count = 1): Promise<this> {
    this.submission = new RecordingSubmission(this.end);
    const queue = new ScoreSubmissionQueue({
      pending: this.pending,
      ids: new SequentialIdGenerator(),
      clock: { now: () => NOW },
      submit: this.submission,
    });
    const userId = AuthSessionMother.aPlayer().userId;
    try {
      for (let game = 0; game < count; game += 1)
        await queue.enqueue(FinishedGameMother.aFinishedGame(), userId);
    } catch (error: unknown) {
      this.failure = error;
    }
    this.enqueued = true;
    return this;
  }

  /** The outbox holds the finished game once per id, for the player, at `NOW`. */
  async thenTheOutboxHolds(...sessionIds: string[]): Promise<this> {
    this.ensureEnqueued();
    expect(await this.pending.list()).toEqual(sessionIds.map(scoreWithId));
    return this;
  }

  thenSubmissionsStarted(count: number): this {
    this.ensureEnqueued();
    expect(this.submission?.timesStarted()).toBe(count);
    return this;
  }

  thenFinishingTheGameDoesNotFail(): this {
    this.ensureEnqueued();
    expect(this.failure).toBeUndefined();
    return this;
  }

  private ensureEnqueued(): void {
    if (!this.enqueued) {
      throw new Error('ScoreSubmissionQueueTestAPI: call whenGamesFinish()');
    }
  }
}

/**
 * Testing API: the progress outbox when a game finishes (CU-07 step 4,
 * CU-12). `when` enqueues a variant in a `ProgressSyncQueue`; `then` checks
 * the sync outbox and whether the sync started.
 */
export class ProgressSyncQueueTestAPI {
  private readonly pending = new InMemoryPendingProgressSyncs();
  private readonly sync = new RecordingSync();
  private enqueued = false;

  async whenAGameOf(gameId: GameId): Promise<this> {
    await new ProgressSyncQueue({
      pending: this.pending,
      sync: this.sync,
    }).enqueue(gameId, AuthSessionMother.aPlayer().userId);
    this.enqueued = true;
    return this;
  }

  /** The outbox holds these variants for the logged-in player, in order. */
  thenTheOutboxHolds(...gameIds: GameId[]): this {
    this.ensureEnqueued();
    const userId = AuthSessionMother.aPlayer().userId;
    expect(this.pending.entries()).toEqual(
      gameIds.map((gameId) => ({ userId, gameId })),
    );
    return this;
  }

  thenTheSyncIsStarted(): this {
    this.ensureEnqueued();
    expect(this.sync.timesStarted()).toBe(1);
    return this;
  }

  thenTheSyncIsNotStarted(): this {
    this.ensureEnqueued();
    expect(this.sync.timesStarted()).toBe(0);
    return this;
  }

  private ensureEnqueued(): void {
    if (!this.enqueued) {
      throw new Error('ProgressSyncQueueTestAPI: call whenAGameOf()');
    }
  }
}

function scoreWithId(sessionId: string): PendingScore {
  const game = FinishedGameMother.aFinishedGame();
  return {
    sessionId,
    userId: AuthSessionMother.aPlayer().userId,
    gameId: game.gameId,
    levelId: game.levelId,
    score: game.score,
    seed: game.seed,
    moveCount: game.moveCount,
    durationMs: game.durationMs,
    finishedAt: NOW,
  };
}
