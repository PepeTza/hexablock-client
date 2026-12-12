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

/** A score already queued, as `given` records it. */
type QueuedScore =
  | { readonly owner: 'player'; readonly sessionId: string }
  | { readonly owner: 'another-account' };

/**
 * Testing API: the outbox of scores not sent yet on the local SQLite
 * database (CU-13, RN-42). `given` records the session ids the player
 * already queued and whether another account left a score; `when` queues
 * them from `PendingScoreMother`, runs the action on a
 * `SqlitePendingScoreStore` and reads the outbox and the player's unsent
 * count; `then` checks them.
 */
export class PendingScoreStoreTestAPI extends LocalDatabaseTestAPI<SqlitePendingScoreStore> {
  private readonly queued: QueuedScore[] = [];
  private outbox: readonly PendingScore[] | undefined;
  private unsent: number | undefined;

  givenThePlayerQueued(...sessionIds: string[]): this {
    this.queued.push(
      ...sessionIds.map((sessionId) => ({
        owner: 'player' as const,
        sessionId,
      })),
    );
    return this;
  }

  givenAnotherAccountLeftAScore(): this {
    this.queued.push({ owner: 'another-account' });
    return this;
  }

  whenThePlayerQueues(...sessionIds: string[]): Promise<this> {
    return this.adding(() => sessionIds.map(scoreOfThePlayer));
  }

  /** A Hexa Fit score (a level, no seed), then a Hexa Lines one (a seed, no level). */
  whenAScoreOfALevelAndOneOfAnEndlessGameAreQueued(): Promise<this> {
    return this.adding(() => [
      PendingScoreMother.aScoreOfALevel(),
      PendingScoreMother.aScoreOfThePlayer(),
    ]);
  }

  /** A score of a session already queued, with another score. */
  whenTheSameSessionIsQueuedWithAnotherScore(sessionId: string): Promise<this> {
    return this.adding(() => [
      PendingScoreMother.aScoreOfThePlayer({ sessionId, score: 999 }),
    ]);
  }

  whenAScoreWithDecimalsIsQueued(): Promise<this> {
    return this.adding(() => [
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

  /** Reading the outbox also counts the player's unsent scores. */
  whenThePlayersUnsentScoresAreCounted(): Promise<this> {
    return this.run(noAction, this.readOutbox);
  }

  /** The player's scores with these session ids, and only them, in order. */
  thenTheOutboxHolds(...sessionIds: string[]): this {
    return this.outboxIs(sessionIds.map(scoreOfThePlayer));
  }

  /** The score of a level and the score of an endless game, both whole. */
  thenBothScoresAreKept(): this {
    return this.outboxIs([
      PendingScoreMother.aScoreOfALevel(),
      PendingScoreMother.aScoreOfThePlayer(),
    ]);
  }

  /** Only the score another account left is still queued. */
  thenOnlyTheOtherAccountsScoreIsLeft(): this {
    return this.outboxIs([PendingScoreMother.aScoreOfAnotherAccount()]);
  }

  /** The player's scores still unsent, as the logout warning counts them. */
  thenTheUnsentCountIs(count: number): this {
    this.ensureRan();
    expect(this.unsent).toBe(count);
    return this;
  }

  protected storeOn(schema: SqliteSchema): SqlitePendingScoreStore {
    return new SqlitePendingScoreStore(schema);
  }

  protected async holding(store: SqlitePendingScoreStore): Promise<void> {
    for (const queued of this.queued) {
      await store.add(
        queued.owner === 'player'
          ? scoreOfThePlayer(queued.sessionId)
          : PendingScoreMother.aScoreOfAnotherAccount(),
      );
    }
  }

  private adding(scores: () => readonly PendingScore[]): Promise<this> {
    return this.run(async (store) => {
      for (const score of scores()) await store.add(score);
    }, this.readOutbox);
  }

  private outboxIs(expected: readonly PendingScore[]): this {
    this.ensureRan();
    expect(this.outbox).toEqual(expected);
    return this;
  }

  private readonly readOutbox = async (
    store: SqlitePendingScoreStore,
  ): Promise<void> => {
    this.outbox = await store.list();
    this.unsent = await store.countUnsent(AuthSessionMother.aPlayer().userId);
  };
}

function scoreOfThePlayer(sessionId: string): PendingScore {
  return PendingScoreMother.aScoreOfThePlayer({ sessionId });
}

/**
 * Testing API: the progress sync outbox on the local SQLite database (CU-12,
 * RN-42). `given` records the variants each account already queued, in
 * order; `when` queues them, runs the action on a
 * `SqlitePendingProgressSyncStore` and reads the outbox; `then` checks it.
 */
export class PendingProgressSyncStoreTestAPI extends LocalDatabaseTestAPI<SqlitePendingProgressSyncStore> {
  private readonly queued: (readonly [Owner, GameId])[] = [];
  private outbox: readonly PendingProgressSync[] | undefined;
  private unsent: number | undefined;

  givenThePlayerQueued(...gameIds: GameId[]): this {
    this.queued.push(...gameIds.map((gameId) => ['player', gameId] as const));
    return this;
  }

  givenAnotherAccountQueued(gameId: GameId): this {
    this.queued.push(['another-account', gameId]);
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
    for (const [owner, gameId] of this.queued) {
      await store.add(entryOf(owner, gameId));
    }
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
