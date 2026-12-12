import type { PendingProgressSync } from '@application/ports/pending-progress-sync-store';
import type { PendingScore } from '@application/ports/pending-score-store';
import { SqlitePendingProgressSyncStore } from '@adapters/persistence/sqlite-pending-progress-sync-store';
import { SqlitePendingScoreStore } from '@adapters/persistence/sqlite-pending-score-store';
import type { SqliteSchema } from '@adapters/persistence/sqlite-schema';
import type { GameId } from '@domain/progress/player-progress';

import { AuthSessionMother } from '../auth-session/auth-session-mother';
import {
  ANOTHER_ACCOUNT_ID,
  type Owner,
  PendingScoreMother,
} from '../score-submission/pending-score-mother';
import { LocalDatabaseTestAPI, noAction } from './local-database-test-api';

/**
 * Testing API: the outbox of scores not sent yet on the local SQLite
 * database (CU-13, RN-42). `given` records the session ids the player
 * already queued and whether another account left a score; `when` queues
 * them from `PendingScoreMother`, runs the action on a
 * `SqlitePendingScoreStore` and reads the outbox; `then` checks it by
 * session id.
 */
export class PendingScoreStoreTestAPI extends LocalDatabaseTestAPI<SqlitePendingScoreStore> {
  private readonly queued: PendingScore[] = [];
  /** Every score this test made, by session id: the first one wins. */
  private readonly made = new Map<string, PendingScore>();
  private outbox: readonly PendingScore[] = [];
  private unsent: number | undefined;

  givenThePlayerQueued(...sessionIds: string[]): this {
    this.queued.push(...sessionIds.map((id) => this.scoreOfThePlayer(id)));
    return this;
  }

  givenAnotherAccountLeftAScore(): this {
    this.queued.push(
      this.remember(PendingScoreMother.aScoreOfAnotherAccount()),
    );
    return this;
  }

  whenThePlayerQueues(...sessionIds: string[]): Promise<this> {
    return this.adding(sessionIds.map((id) => this.scoreOfThePlayer(id)));
  }

  /** A Hexa Fit score (a level, no seed), then a Hexa Lines one (a seed, no level). */
  whenAScoreOfALevelAndOneOfAnEndlessGameAreQueued(): Promise<this> {
    return this.adding([
      this.remember(PendingScoreMother.aScoreOfALevel()),
      this.scoreOfThePlayer('score-1'),
    ]);
  }

  /** The first queued session again, with another score. */
  whenTheSameSessionIsQueuedWithAnotherScore(): Promise<this> {
    return this.adding([
      PendingScoreMother.aScoreOfThePlayer({
        sessionId: 'score-1',
        score: 999,
      }),
    ]);
  }

  whenAScoreWithDecimalsIsQueued(): Promise<this> {
    return this.adding([
      PendingScoreMother.aScoreOfThePlayer({ sessionId: 'bad', score: 10.5 }),
    ]);
  }

  whenTheScoreIsSent(sessionId: string): Promise<this> {
    return this.run((store) => store.remove(sessionId), this.readOutbox);
  }

  whenTheAppReadsTheOutbox(): Promise<this> {
    return this.run(noAction, this.readOutbox);
  }

  whenThePlayerLogsOut(): Promise<this> {
    return this.run(
      (store) => store.erase(AuthSessionMother.aPlayer().userId),
      this.readOutbox,
    );
  }

  whenThePlayersUnsentScoresAreCounted(): Promise<this> {
    return this.run(async (store) => {
      this.unsent = await store.countUnsent(AuthSessionMother.aPlayer().userId);
    });
  }

  /** The outbox holds exactly the scores with these session ids, in order. */
  thenTheOutboxHolds(...sessionIds: string[]): this {
    this.ensureRan();
    expect(this.outbox).toEqual(sessionIds.map((id) => this.made.get(id)));
    return this;
  }

  /** Only the score another account left is still queued. */
  thenOnlyTheOtherAccountsScoreIsLeft(): this {
    return this.thenTheOutboxHolds(
      PendingScoreMother.aScoreOfAnotherAccount().sessionId,
    );
  }

  thenTheUnsentCountIs(count: number): this {
    this.ensureRan();
    expect(this.unsent).toBe(count);
    return this;
  }

  protected storeOn(schema: SqliteSchema): SqlitePendingScoreStore {
    return new SqlitePendingScoreStore(schema);
  }

  protected async holding(store: SqlitePendingScoreStore): Promise<void> {
    for (const score of this.queued) await store.add(score);
  }

  private adding(scores: readonly PendingScore[]): Promise<this> {
    return this.run(async (store) => {
      for (const score of scores) await store.add(score);
    }, this.readOutbox);
  }

  private readonly readOutbox = async (
    store: SqlitePendingScoreStore,
  ): Promise<void> => {
    this.outbox = await store.list();
  };

  private scoreOfThePlayer(sessionId: string): PendingScore {
    return this.remember(PendingScoreMother.aScoreOfThePlayer({ sessionId }));
  }

  private remember(score: PendingScore): PendingScore {
    if (!this.made.has(score.sessionId)) this.made.set(score.sessionId, score);
    return score;
  }
}

/**
 * Testing API: the progress sync outbox on the local SQLite database (CU-12,
 * RN-42). `given` records the variants each account already queued, in
 * order; `when` queues them, runs the action on a
 * `SqlitePendingProgressSyncStore` and reads the outbox; `then` checks it.
 */
export class PendingProgressSyncStoreTestAPI extends LocalDatabaseTestAPI<SqlitePendingProgressSyncStore> {
  private readonly queued: PendingProgressSync[] = [];
  private outbox: readonly PendingProgressSync[] = [];
  private unsent: number | undefined;

  givenThePlayerQueued(...gameIds: GameId[]): this {
    this.queued.push(...gameIds.map((gameId) => entryOf('player', gameId)));
    return this;
  }

  givenAnotherAccountQueued(gameId: GameId): this {
    this.queued.push(entryOf('another-account', gameId));
    return this;
  }

  whenThePlayerQueues(...gameIds: GameId[]): Promise<this> {
    return this.run(async (store) => {
      for (const gameId of gameIds) await store.add(entryOf('player', gameId));
    }, this.readOutbox);
  }

  whenThePlayersVariantIsSynced(gameId: GameId): Promise<this> {
    return this.run(
      (store) => store.remove(entryOf('player', gameId)),
      this.readOutbox,
    );
  }

  whenThePlayerLogsOut(): Promise<this> {
    return this.run(
      (store) => store.erase(AuthSessionMother.aPlayer().userId),
      this.readOutbox,
    );
  }

  whenThePlayersUnsentSyncsAreCounted(): Promise<this> {
    return this.run(async (store) => {
      this.unsent = await store.countUnsent(AuthSessionMother.aPlayer().userId);
    });
  }

  /** The outbox holds only the player's entries for these variants, in order. */
  thenThePlayersOutboxHolds(...gameIds: GameId[]): this {
    this.ensureRan();
    expect(this.outbox).toEqual(
      gameIds.map((gameId) => entryOf('player', gameId)),
    );
    return this;
  }

  /** Only the entry another account queued for this variant is left. */
  thenOnlyTheOtherAccountsEntryIsLeft(gameId: GameId): this {
    this.ensureRan();
    expect(this.outbox).toEqual([entryOf('another-account', gameId)]);
    return this;
  }

  thenTheUnsentCountIs(count: number): this {
    this.ensureRan();
    expect(this.unsent).toBe(count);
    return this;
  }

  protected storeOn(schema: SqliteSchema): SqlitePendingProgressSyncStore {
    return new SqlitePendingProgressSyncStore(schema);
  }

  protected async holding(
    store: SqlitePendingProgressSyncStore,
  ): Promise<void> {
    for (const entry of this.queued) await store.add(entry);
  }

  private readonly readOutbox = async (
    store: SqlitePendingProgressSyncStore,
  ): Promise<void> => {
    this.outbox = await store.list();
  };
}

function entryOf(owner: Owner, gameId: GameId): PendingProgressSync {
  const userId =
    owner === 'player'
      ? AuthSessionMother.aPlayer().userId
      : ANOTHER_ACCOUNT_ID;
  return { userId, gameId };
}
