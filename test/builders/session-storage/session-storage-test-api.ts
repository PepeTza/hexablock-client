import type {
  ISqlDatabase,
  SqlRow,
  SqlValue,
} from '@adapters/persistence/sql-database';
import { SqliteBoardConfigStore } from '@adapters/persistence/sqlite-board-config-store';
import { SqliteLevelStore } from '@adapters/persistence/sqlite-level-store';
import { SqlitePendingProgressSyncStore } from '@adapters/persistence/sqlite-pending-progress-sync-store';
import { SqlitePendingScoreStore } from '@adapters/persistence/sqlite-pending-score-store';
import { SqliteProgressRepository } from '@adapters/persistence/sqlite-progress-repository';
import { SqliteSchema } from '@adapters/persistence/sqlite-schema';
import { SqliteSeedConfigStore } from '@adapters/persistence/sqlite-seed-config-store';
import {
  SqliteAudioSettingsStore,
  SqliteHapticsSettingStore,
  SqliteSettingsStore,
} from '@adapters/persistence/sqlite-settings-store';
import type { Either } from '@application/common/either';
import type { PendingProgressSync } from '@application/ports/pending-progress-sync-store';
import type { PendingScore } from '@application/ports/pending-score-store';
import {
  type LogoutResult,
  LogoutUseCase,
} from '@application/use-cases/logout';
import { LevelBuilder } from '@domain/content/level-builder';
import type { LevelDefinition } from '@domain/content/level-definition';
import type { SeedConfig } from '@domain/content/seed-config';
import type { PlayerProgress } from '@domain/progress/player-progress';
import type { AudioSettings } from '@domain/settings/audio-settings';
import {
  createSessionStorage,
  type SessionStorage,
} from '@frameworks/storage/session-storage';

import { AuthSessionMother } from '../auth-session/auth-session-mother';
import { InMemoryAuthSessionStore } from '../fakes/in-memory-auth-session-store';
import { NodeSqliteDatabase } from '../fakes/node-sqlite-database';
import { LevelDataMother } from '../level-builder/level-data-mother';
import { PlayerProgressMother } from '../player-progress/player-progress-mother';
import { PendingScoreMother } from '../score-submission/pending-score-mother';

const SAMPLE_AUDIO: AudioSettings = {
  soundEffectsEnabled: false,
  musicEnabled: true,
  musicVolume: 40,
  effectsVolume: 80,
};

const FIXED_SEED: SeedConfig = { mode: 'fixed', value: 77 };

/** Fake `ISqlDatabase` that refuses every statement (no OPFS handles). */
class UnopenableSqlDatabase implements ISqlDatabase {
  constructor(private readonly error: Error) {}

  run(): Promise<void> {
    return Promise.reject(this.error);
  }

  all(): Promise<readonly SqlRow[]> {
    return Promise.reject(this.error);
  }

  transaction<T>(): Promise<T> {
    return Promise.reject(this.error);
  }
}

/**
 * Fake `ISqlDatabase` that fails its first `PRAGMA user_version` check,
 * then opens normally against `inner` on retry.
 */
class FailOnceSqlDatabase implements ISqlDatabase {
  private failed = false;

  constructor(
    private readonly inner: ISqlDatabase,
    private readonly firstError: Error,
  ) {}

  run(sql: string, params?: readonly SqlValue[]): Promise<void> {
    return this.inner.run(sql, params);
  }

  all(sql: string, params?: readonly SqlValue[]): Promise<readonly SqlRow[]> {
    if (!this.failed) {
      this.failed = true;
      return Promise.reject(this.firstError);
    }
    return this.inner.all(sql, params);
  }

  transaction<T>(work: (tx: ISqlDatabase) => Promise<T>): Promise<T> {
    return this.inner.transaction(work);
  }
}

/**
 * Testing API: exercises `createSessionStorage` with the real SQLite adapters
 * (`SqliteProgressRepository`, `SqliteLevelStore`, `SqliteSeedConfigStore`,
 * `SqlitePendingScoreStore`, `SqlitePendingProgressSyncStore`,
 * `SqliteSettingsStore`, `SqliteAudioSettingsStore`) and `LogoutUseCase`.
 */
export class SessionStorageTestAPI {
  private openError: Error | undefined;
  private web = true;
  private realDb: NodeSqliteDatabase | undefined;
  private sessions = new InMemoryAuthSessionStore(null);
  private storage: SessionStorage | undefined;
  private schema: SqliteSchema | undefined;

  private loadedProgress: PlayerProgress | null | undefined;
  private fitLevels: readonly LevelDefinition[] = [];
  private linesLevels: readonly LevelDefinition[] = [];
  private resolvedSeed: SeedConfig | null | undefined;
  private firstReplaceChanged: boolean | undefined;
  private secondReplaceChanged: boolean | undefined;
  private firstRadiusChanged: boolean | undefined;
  private secondRadiusChanged: boolean | undefined;
  private cachedRadius: number | null | undefined;
  private radiusThroughStorage: number | null | undefined;
  private initialScores: readonly PendingScore[] = [];
  private remainingScoresAfterRemove: readonly PendingScore[] = [];
  private initialSyncs: readonly PendingProgressSync[] = [];
  private remainingSyncsAfterRemove: readonly PendingProgressSync[] = [];
  private loadedLanguage: string | null | undefined;
  private loadedAudio: AudioSettings | null | undefined;
  private unconfirmedLogout: Either<Error, LogoutResult> | undefined;
  private confirmedLogout: Either<Error, LogoutResult> | undefined;
  private cleanLogout: Either<Error, LogoutResult> | undefined;
  private firstReadError: unknown;
  private outsideWebError: unknown;

  givenTheBrowserCannotOpenOpfs(): this {
    this.openError = new Error('Backend does not support this operation');
    return this;
  }

  givenTheBrowserReportsUnsupportedVfs(): this {
    this.openError = new Error('AccessHandlePoolVFS unavailable');
    return this;
  }

  givenTheFirstOpenFailsWithDatabaseError(): this {
    this.openError = new Error('migration failed');
    return this;
  }

  givenRunningOutsideWeb(): this {
    this.web = false;
    return this;
  }

  givenThePlayerIsLoggedIn(): this {
    this.sessions = new InMemoryAuthSessionStore(AuthSessionMother.aPlayer());
    return this;
  }

  async whenScoresSyncsSettingsAndLogoutRunInSessionOnlyMode(): Promise<void> {
    const storage = this.buildStorage({ failEveryOpen: true });
    const player = AuthSessionMother.aPlayer();
    const logout = new LogoutUseCase({
      sessions: this.sessions,
      sendQueued: [],
      localData: [
        storage.pendingScores,
        storage.pendingProgressSyncs,
        storage.progress,
      ],
    });

    await storage.progress.save(
      PlayerProgressMother.aPlayerProgress({
        gameId: 'hexa-lines',
        highScore: 320,
      }),
    );
    await storage.pendingScores.add(
      PendingScoreMother.aScoreOfThePlayer({ sessionId: 'score-1' }),
    );
    await storage.pendingScores.add(
      PendingScoreMother.aScoreOfThePlayer({ sessionId: 'score-2' }),
    );
    this.initialScores = await storage.pendingScores.list();
    await storage.pendingScores.remove('score-1');
    this.remainingScoresAfterRemove = await storage.pendingScores.list();

    await storage.pendingProgressSyncs.add({
      userId: player.userId,
      gameId: 'hexa-lines',
    });
    await storage.pendingProgressSyncs.add({
      userId: player.userId,
      gameId: 'hexa-fit',
    });
    this.initialSyncs = await storage.pendingProgressSyncs.list();
    await storage.pendingProgressSyncs.remove({
      userId: player.userId,
      gameId: 'hexa-fit',
    });
    this.remainingSyncsAfterRemove = await storage.pendingProgressSyncs.list();

    await storage.languageSettings.save('es');
    await storage.audioSettings.save(SAMPLE_AUDIO);
    this.loadedLanguage = await storage.languageSettings.load();
    this.loadedAudio = await storage.audioSettings.load();

    this.unconfirmedLogout = await logout.execute({ confirmDataLoss: false });
    this.confirmedLogout = await logout.execute({ confirmDataLoss: true });

    await this.sessions.save(player);
    this.cleanLogout = await logout.execute({ confirmDataLoss: false });
    this.loadedProgress = await storage.progress.findByGame('hexa-lines');
  }

  async whenProgressLevelsAndSeedsAreStored(): Promise<void> {
    const storage = this.buildStorage({ failEveryOpen: true });
    const second = LevelBuilder.fromData(
      LevelDataMother.aLevelData({ id: 'level-2', order: 2 }),
    );
    const first = LevelBuilder.fromData(
      LevelDataMother.aLevelData({ id: 'level-1', order: 1 }),
    );

    await storage.progress.save(
      PlayerProgressMother.aPlayerProgress({
        gameId: 'hexa-fit',
        highScore: 500,
      }),
    );
    await storage.levels.append([second, first, first]);

    this.firstReplaceChanged = await storage.seedConfigs.replace('hexa-fit', [
      { levelId: null, config: FIXED_SEED },
    ]);
    this.secondReplaceChanged = await storage.seedConfigs.replace('hexa-fit', [
      { levelId: null, config: FIXED_SEED },
    ]);

    this.loadedProgress = await storage.progress.findByGame('hexa-fit');
    this.fitLevels = await storage.levels.findByGame('hexa-fit');
    this.linesLevels = await storage.levels.findByGame('hexa-lines');
    this.resolvedSeed = await storage.seedConfigs.findSeedConfig('hexa-fit');

    this.firstRadiusChanged = await storage.boardConfigs.replace(
      'hexa-merge',
      4,
    );
    this.secondRadiusChanged = await storage.boardConfigs.replace(
      'hexa-merge',
      4,
    );
    this.cachedRadius = await storage.boardConfigs.read('hexa-merge');
  }

  async whenReadingLevelsTwiceAfterFirstFailure(): Promise<void> {
    const storage = this.buildStorage({ failEveryOpen: false });
    try {
      await storage.levels.findByGame('hexa-fit');
    } catch (error) {
      this.firstReadError = error;
    }
    this.fitLevels = await storage.levels.findByGame('hexa-fit');
  }

  async whenOpeningOutsideWeb(): Promise<void> {
    const storage = this.buildStorage({ failEveryOpen: true });
    try {
      await storage.progress.findByGame('hexa-fit');
    } catch (error) {
      this.outsideWebError = error;
    }
  }

  async whenAllStoresPersistToRealDatabase(): Promise<void> {
    const storage = this.buildStorage({ failEveryOpen: false });
    const player = AuthSessionMother.aPlayer();

    await storage.progress.save(
      PlayerProgressMother.aPlayerProgress({
        gameId: 'hexa-sort',
        highScore: 810,
      }),
    );
    await storage.levels.append([
      LevelBuilder.fromData(LevelDataMother.aLevelData()),
    ]);
    this.firstReplaceChanged = await storage.seedConfigs.replace('hexa-fit', [
      { levelId: null, config: FIXED_SEED },
    ]);
    await storage.pendingScores.add(PendingScoreMother.aScoreOfThePlayer());
    await storage.pendingProgressSyncs.add({
      userId: player.userId,
      gameId: 'hexa-sort',
    });
    await storage.languageSettings.save('es');
    await storage.audioSettings.save(SAMPLE_AUDIO);
    this.firstRadiusChanged = await storage.boardConfigs.replace(
      'hexa-merge',
      4,
    );
    this.radiusThroughStorage = await storage.boardConfigs.read('hexa-merge');

    const schema = this.ensureSchema();
    this.loadedProgress = await new SqliteProgressRepository(schema).findByGame(
      'hexa-sort',
    );
    this.fitLevels = await new SqliteLevelStore(schema).findByGame('hexa-fit');
    this.resolvedSeed = await new SqliteSeedConfigStore(schema).findSeedConfig(
      'hexa-fit',
    );
    this.initialScores = await new SqlitePendingScoreStore(schema).list();
    this.initialSyncs = await new SqlitePendingProgressSyncStore(schema).list();
    this.loadedLanguage = await new SqliteSettingsStore(schema).load();
    this.loadedAudio = await new SqliteAudioSettingsStore(schema).load();
    this.cachedRadius = await new SqliteBoardConfigStore(schema).read(
      'hexa-merge',
    );
  }

  async thenOutboxesKeepItemsUntilLogoutClearsAccountData(): Promise<void> {
    expect(this.initialScores.map((item) => item.sessionId)).toEqual([
      'score-1',
      'score-2',
    ]);
    expect(
      this.remainingScoresAfterRemove.map((item) => item.sessionId),
    ).toEqual(['score-2']);
    expect(this.initialSyncs.map((item) => item.gameId)).toEqual([
      'hexa-lines',
      'hexa-fit',
    ]);
    expect(this.remainingSyncsAfterRemove.map((item) => item.gameId)).toEqual([
      'hexa-lines',
    ]);
    expect(this.loadedLanguage).toBe('es');
    expect(this.loadedAudio).toEqual(SAMPLE_AUDIO);
    expect(
      this.unconfirmedLogout?.fold(
        () => null,
        (value) => value,
      ),
    ).toEqual({ status: 'confirmation-required', unsent: 2 });
    expect(
      this.confirmedLogout?.fold(
        () => null,
        (value) => value,
      ),
    ).toEqual({ status: 'logged-out' });
    expect(
      this.cleanLogout?.fold(
        () => null,
        (value) => value,
      ),
    ).toEqual({ status: 'logged-out' });

    const player = AuthSessionMother.aPlayer();
    const storage = this.ensureStorage();
    expect(await this.sessions.load()).toBeNull();
    expect(await storage.pendingScores.countUnsent(player.userId)).toBe(0);
    expect(await storage.pendingProgressSyncs.countUnsent(player.userId)).toBe(
      0,
    );
    expect(await storage.progress.countUnsent(player.userId)).toBe(0);
    expect(this.loadedProgress).toBeNull();
    expect(storage.sessionOnly()).toBe(true);
  }

  thenTheSessionProgressSortedLevelsAndSeedsAreKept(): void {
    expect(this.loadedProgress).toEqual(
      PlayerProgressMother.aPlayerProgress({
        gameId: 'hexa-fit',
        highScore: 500,
      }),
    );
    expect(this.fitLevels.map((level) => level.id)).toEqual([
      'level-1',
      'level-2',
    ]);
    expect(this.linesLevels).toEqual([]);
    expect(this.resolvedSeed).toEqual(FIXED_SEED);
    expect(this.firstReplaceChanged).toBe(true);
    expect(this.secondReplaceChanged).toBe(false);
    expect(this.cachedRadius).toBe(4);
    expect(this.firstRadiusChanged).toBe(true);
    expect(this.secondRadiusChanged).toBe(false);
    expect(this.ensureStorage().sessionOnly()).toBe(true);
  }

  thenTheFailurePropagatedAndTheRetrySucceeded(): void {
    expect(this.firstReadError instanceof Error).toBe(true);
    expect(this.fitLevels).toEqual([]);
    expect(this.ensureStorage().sessionOnly()).toBe(false);
  }

  thenTheErrorPropagatedWithoutSessionFallback(): void {
    expect(this.outsideWebError instanceof Error).toBe(true);
    expect(this.ensureStorage().sessionOnly()).toBe(false);
  }

  thenTheRealDatabasePersistedEveryStore(): void {
    expect(this.loadedProgress).toEqual(
      PlayerProgressMother.aPlayerProgress({
        gameId: 'hexa-sort',
        highScore: 810,
      }),
    );
    expect(this.fitLevels.map((level) => level.id)).toEqual(['level-1']);
    expect(this.firstReplaceChanged).toBe(true);
    expect(this.resolvedSeed).toEqual(FIXED_SEED);
    expect(this.firstRadiusChanged).toBe(true);
    expect(this.cachedRadius).toBe(4);
    expect(this.radiusThroughStorage).toBe(4);
    expect(this.initialScores).toHaveLength(1);
    expect(this.initialSyncs.map((item) => item.gameId)).toEqual(['hexa-sort']);
    expect(this.loadedLanguage).toBe('es');
    expect(this.loadedAudio).toEqual(SAMPLE_AUDIO);
    expect(this.ensureStorage().sessionOnly()).toBe(false);
  }

  cleanUp(): void {
    this.realDb?.close();
    this.realDb = undefined;
  }

  private buildStorage(options: {
    readonly failEveryOpen: boolean;
  }): SessionStorage {
    let db: ISqlDatabase;
    if (options.failEveryOpen) {
      db = new UnopenableSqlDatabase(
        this.openError ?? new Error('Backend does not support this operation'),
      );
    } else {
      this.realDb = new NodeSqliteDatabase();
      db =
        this.openError === undefined
          ? this.realDb
          : new FailOnceSqlDatabase(this.realDb, this.openError);
    }

    const schema = new SqliteSchema(db);
    this.schema = schema;
    const storage = createSessionStorage({
      open: () => schema.open(),
      persisted: {
        progress: new SqliteProgressRepository(schema),
        levels: new SqliteLevelStore(schema),
        seedConfigs: new SqliteSeedConfigStore(schema),
        boardConfigs: new SqliteBoardConfigStore(schema),
        pendingScores: new SqlitePendingScoreStore(schema),
        pendingProgressSyncs: new SqlitePendingProgressSyncStore(schema),
        languageSettings: new SqliteSettingsStore(schema),
        audioSettings: new SqliteAudioSettingsStore(schema),
        hapticsSettings: new SqliteHapticsSettingStore(schema),
      },
      web: this.web,
    });
    this.storage = storage;
    return storage;
  }

  private ensureStorage(): SessionStorage {
    if (this.storage === undefined) {
      throw new Error('Call a when... method first');
    }
    return this.storage;
  }

  private ensureSchema(): SqliteSchema {
    if (this.schema === undefined) {
      throw new Error('Call a when... method first');
    }
    return this.schema;
  }
}
