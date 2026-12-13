import { ProgressUpdateQueue } from '@application/common/progress-update-queue';
import type { Either } from '@application/common/either';
import { FinishGameUseCase } from '@application/use-cases/finish-game';
import {
  type PullProgressReport,
  PullProgressUseCase,
} from '@application/use-cases/pull-progress';
import {
  type SyncProgressReport,
  SyncProgressUseCase,
} from '@application/use-cases/sync-progress';
import { VariantFactoryRegistry } from '@domain/engine/game/variant-factory';
import type { GameId, PlayerProgress } from '@domain/progress/player-progress';
import { LinesVariantFactory } from '@domain/variants/hexa-lines/lines-variant-factory';

import { AuthSessionMother, NOW } from '../auth-session/auth-session-mother';
import {
  type SessionState,
  storedSessionFor,
} from '../auth-session/session-state';
import { FixedSessionProvider } from '../fakes/fixed-session-provider';
import { InMemoryAuthSessionStore } from '../fakes/in-memory-auth-session-store';
import { InMemoryPendingProgressSyncs } from '../fakes/in-memory-pending-progress-syncs';
import {
  InMemoryProgressServer,
  type ProgressServerMood,
} from '../fakes/in-memory-progress-server';
import { InMemoryProgressRepository } from '../fakes/in-memory-progress-repository';
import { InMemoryScoreSubmissionQueue } from '../fakes/in-memory-score-submission-queue';
import { RecordingEventBus } from '../fakes/recording-event-bus';
import { RecordingLogger } from '../fakes/recording-logger';
import { RecordingSync } from '../fakes/recording-sync';
import { FinishedGameMother } from '../finish-game/finished-game-mother';
import {
  PlayerProgressMother,
  type SavedLevel,
} from '../player-progress/player-progress-mother';
import {
  ANOTHER_ACCOUNT_ID,
  type Owner,
} from '../score-submission/pending-score-mother';

/** One variant waiting in the sync outbox, and whose it is. */
export interface QueuedEntry {
  readonly owner: Owner;
  readonly gameId: GameId;
}

/** A variant's progress in primitives: Hexa Lines keeps a high score, Hexa Fit its levels. */
type Progress =
  | { readonly gameId: 'hexa-lines'; readonly highScore: number }
  | { readonly gameId: 'hexa-fit'; readonly levels: readonly SavedLevel[] };

/**
 * Shared part of the progress sync scenarios (CU-11, CU-12): the progress on
 * the phone and on the server, the session and how the server answers.
 * `given` records them in primitives; each subclass's `when` builds the
 * fakes from them (the local store, the sync outbox, the progress server)
 * and runs its use case; `then` reads the fakes' final state.
 */
abstract class ProgressSyncScenario<TReport> {
  private readonly onThePhone: Progress[] = [];
  private readonly onTheServer: Progress[] = [];
  private mood: ProgressServerMood = 'merges';
  private session: SessionState = 'active';
  protected readonly queued: QueuedEntry[] = [];
  protected readonly progress = new InMemoryProgressRepository();
  protected readonly pending = new InMemoryPendingProgressSyncs();
  protected readonly progressUpdates = new ProgressUpdateQueue();
  protected readonly finishedGames: Promise<unknown>[] = [];
  protected readonly server = new InMemoryProgressServer(
    AuthSessionMother.aPlayer().accessToken,
  );
  protected outcome: Either<Error, TReport> | undefined;

  givenTheLinesHighScoreOnThePhone(highScore: number): this {
    this.onThePhone.push({ gameId: 'hexa-lines', highScore });
    return this;
  }

  givenTheFitLevelsOnThePhone(...levels: SavedLevel[]): this {
    this.onThePhone.push({ gameId: 'hexa-fit', levels });
    return this;
  }

  /** The account reached this on another phone. */
  givenTheLinesHighScoreOnTheServer(highScore: number): this {
    this.onTheServer.push({ gameId: 'hexa-lines', highScore });
    return this;
  }

  givenTheFitLevelsOnTheServer(...levels: SavedLevel[]): this {
    this.onTheServer.push({ gameId: 'hexa-fit', levels });
    return this;
  }

  givenTheServerIsOffline(): this {
    this.mood = 'offline';
    return this;
  }

  givenTheServerRejectsTheToken(): this {
    this.mood = 'rejects-token';
    return this;
  }

  givenTheServerRejectsItAsInvalid(): this {
    this.mood = 'rejects-as-invalid';
    return this;
  }

  givenTheSessionIs(state: Exclude<SessionState, 'active'>): this {
    this.session = state;
    return this;
  }

  async thenTheLinesHighScoreOnThePhoneIs(highScore: number): Promise<this> {
    this.theReport();
    expect(await this.progress.findByGame('hexa-lines')).toEqual(
      progressOf({ gameId: 'hexa-lines', highScore }),
    );
    return this;
  }

  async thenTheFitLevelsOnThePhoneAre(...levels: SavedLevel[]): Promise<this> {
    this.theReport();
    expect(await this.progress.findByGame('hexa-fit')).toEqual(
      progressOf({ gameId: 'hexa-fit', levels }),
    );
    return this;
  }

  /** The sync outbox holds exactly these entries, in order. */
  thenTheOutboxHolds(...entries: QueuedEntry[]): this {
    this.theReport();
    expect(this.pending.entries()).toEqual(entries.map(entryOf));
    return this;
  }

  thenTheReportIs(report: TReport): this {
    expect(this.theReport()).toEqual(report);
    return this;
  }

  /** Fills the fakes from what `given` recorded. */
  protected async prepare(): Promise<void> {
    for (const each of this.onThePhone) this.progress.holding(progressOf(each));
    for (const each of this.onTheServer) this.server.holding(progressOf(each));
    for (const entry of this.queued) await this.pending.add(entryOf(entry));
    this.server.answering(this.mood);
  }

  protected deps() {
    return {
      progress: this.progress,
      pending: this.pending,
      api: this.server,
      sessions: new InMemoryAuthSessionStore(storedSessionFor(this.session)),
      clock: { now: () => NOW },
      progressUpdates: this.progressUpdates,
    };
  }

  /** Runs a real `FinishGameUseCase` sharing `progress` and `progressUpdates`. */
  protected finishLinesGame(score: number): Promise<unknown> {
    const factories = new VariantFactoryRegistry();
    factories.register('hexa-lines', new LinesVariantFactory());
    const sessions = new FixedSessionProvider();
    sessions.setActive(true);
    const finishGame = new FinishGameUseCase({
      factories,
      progress: this.progress,
      sessions,
      scoreQueue: new InMemoryScoreSubmissionQueue(),
      progressSyncQueue: {
        enqueue: (gameId) =>
          this.pending.add({
            userId: AuthSessionMother.aPlayer().userId,
            gameId,
          }),
      },
      eventBus: new RecordingEventBus(),
      logger: new RecordingLogger(),
      progressUpdates: this.progressUpdates,
    });
    return finishGame.execute(FinishedGameMother.aFinishedGame({ score }));
  }

  protected theReport(): TReport {
    if (this.outcome === undefined) {
      throw new Error(`${this.constructor.name}: call a when…() method first`);
    }
    return this.outcome.fold(
      (error) => {
        throw error;
      },
      (report) => report,
    );
  }
}

/**
 * Testing API: the queued progress is sent to the server (CU-12). Queued
 * entries are recorded apart from the progress, so a test can queue a
 * variant with nothing saved.
 */
export class SyncProgressTestAPI extends ProgressSyncScenario<SyncProgressReport> {
  private readonly logger = new RecordingLogger();
  private finishesWithHighScore: number | null = null;
  private finishesBetweenRereadAndSave: number | null = null;

  givenQueuedForThePlayer(...gameIds: GameId[]): this {
    for (const gameId of gameIds) this.queued.push({ owner: 'player', gameId });
    return this;
  }

  givenQueuedForAnotherAccount(gameId: GameId): this {
    this.queued.push({ owner: 'another-account', gameId });
    return this;
  }

  /** While the push is on its way, a Hexa Lines game finishes with `highScore`. */
  givenAGameFinishesWhileSending(highScore: number): this {
    this.finishesWithHighScore = highScore;
    return this;
  }

  /** While SyncProgress re-reads before saving, a Hexa Lines game finishes. */
  givenAGameFinishesBetweenRereadAndSave(highScore: number): this {
    this.finishesBetweenRereadAndSave = highScore;
    return this;
  }

  async whenTheProgressIsSynced(): Promise<this> {
    this.outcome = await (await this.theUseCase()).execute();
    await Promise.all(this.finishedGames);
    return this;
  }

  /** The second sync starts while the first one's push waits for the server. */
  async whenTheSyncIsStartedTwiceAtOnce(): Promise<this> {
    const useCase = await this.theUseCase();
    this.server.holdPushes();
    const first = useCase.execute();
    const second = useCase.execute();
    this.server.releasePushes();
    [, this.outcome] = await Promise.all([first, second]);
    return this;
  }

  thenTheServerReceivedPushes(count: number): this {
    this.theReport();
    expect(this.server.pushesReceived()).toBe(count);
    return this;
  }

  thenNoTwoPushesRanAtOnce(): this {
    this.theReport();
    expect(this.server.mostPushesAtOnce()).toBe(1);
    return this;
  }

  thenTheDropIsWarned(): this {
    this.theReport();
    expect(this.logger.warnings().map(({ message }) => message)).toEqual([
      'Progress sync dropped: rejected as malformed',
    ]);
    return this;
  }

  private async theUseCase(): Promise<SyncProgressUseCase> {
    await this.prepare();
    const finished = this.finishesWithHighScore;
    if (finished !== null)
      this.server.whilePushing(() =>
        this.progress.save(
          progressOf({ gameId: 'hexa-lines', highScore: finished }),
        ),
      );
    const betweenRereadAndSave = this.finishesBetweenRereadAndSave;
    if (betweenRereadAndSave !== null) {
      this.progress.onNthRead(2, async () => {
        this.finishedGames.push(this.finishLinesGame(betweenRereadAndSave));
        await flushMicrotasks();
      });
    }
    return new SyncProgressUseCase({ ...this.deps(), logger: this.logger });
  }
}

/** Testing API: a session starts and the account's progress is pulled (CU-11 step 3, CU-10 step 7). */
export class PullProgressTestAPI extends ProgressSyncScenario<PullProgressReport> {
  private readonly sync = new RecordingSync();
  private finishesDuringPull: number | null = null;

  /** While PullProgress reads before merging, a Hexa Lines game finishes. */
  givenAGameFinishesDuringPull(highScore: number): this {
    this.finishesDuringPull = highScore;
    return this;
  }

  async whenASessionStarts(): Promise<this> {
    await this.prepare();
    const duringPull = this.finishesDuringPull;
    if (duringPull !== null) {
      this.progress.onNthRead(1, async () => {
        this.finishedGames.push(this.finishLinesGame(duringPull));
        await flushMicrotasks();
      });
    }
    this.outcome = await new PullProgressUseCase({
      ...this.deps(),
      gameIds: ['hexa-lines', 'hexa-fit', 'hexa-sort', 'hexa-merge'],
      sync: this.sync,
    }).execute();
    await Promise.all(this.finishedGames);
    return this;
  }

  thenTheSyncIsStarted(): this {
    this.theReport();
    expect(this.sync.timesStarted()).toBe(1);
    return this;
  }

  thenTheSyncIsNotStarted(): this {
    this.theReport();
    expect(this.sync.timesStarted()).toBe(0);
    return this;
  }
}

/** Yields enough microtask turns for unserialized overlapping async chains to finish. */
async function flushMicrotasks(ticks = 10): Promise<void> {
  for (let i = 0; i < ticks; i += 1) {
    await Promise.resolve();
  }
}

function progressOf(progress: Progress): PlayerProgress {
  return progress.gameId === 'hexa-lines'
    ? PlayerProgressMother.aPlayerProgress({
        gameId: 'hexa-lines',
        highScore: progress.highScore,
      })
    : PlayerProgressMother.withTheLevels(progress.levels, {
        gameId: 'hexa-fit',
      });
}

function entryOf({ owner, gameId }: QueuedEntry) {
  return {
    userId:
      owner === 'player'
        ? AuthSessionMother.aPlayer().userId
        : ANOTHER_ACCOUNT_ID,
    gameId,
  };
}
