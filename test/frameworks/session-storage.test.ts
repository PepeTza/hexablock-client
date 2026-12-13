import type {
  ISqlDatabase,
  SqlRow,
  SqlValue,
} from '@adapters/persistence/sql-database';
import { SqliteLevelStore } from '@adapters/persistence/sqlite-level-store';
import { SqlitePendingProgressSyncStore } from '@adapters/persistence/sqlite-pending-progress-sync-store';
import { SqlitePendingScoreStore } from '@adapters/persistence/sqlite-pending-score-store';
import { SqliteProgressRepository } from '@adapters/persistence/sqlite-progress-repository';
import { SqliteSchema } from '@adapters/persistence/sqlite-schema';
import { SqliteSeedConfigStore } from '@adapters/persistence/sqlite-seed-config-store';
import {
  SqliteAudioSettingsStore,
  SqliteSettingsStore,
} from '@adapters/persistence/sqlite-settings-store';
import type { Either } from '@application/common/either';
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
import { AuthSessionMother } from '@test/builders/auth-session/auth-session-mother';
import { InMemoryAuthSessionStore } from '@test/builders/fakes/in-memory-auth-session-store';
import { NodeSqliteDatabase } from '@test/builders/fakes/node-sqlite-database';
import { LevelDataMother } from '@test/builders/level-builder/level-data-mother';
import { PlayerProgressMother } from '@test/builders/player-progress/player-progress-mother';
import { PendingScoreMother } from '@test/builders/score-submission/pending-score-mother';

const SAMPLE_AUDIO: AudioSettings = {
  soundEffectsEnabled: false,
  musicEnabled: true,
  musicVolume: 40,
  effectsVolume: 80,
};

const FIXED_SEED: SeedConfig = { mode: 'fixed', value: 77 };

/** Fake `ISqlDatabase` that refuses every query with `error` (no OPFS handles). */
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
 * Fake `ISqlDatabase` that fails its first `PRAGMA user_version` check with
 * `firstError`, then opens normally against `inner` on retry.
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

/** Testing API: session-only fallback wired with the real SQLite adapters. */
class SessionStorageTestAPI {
  private openErrors: Error[] = [];
  private realDb: NodeSqliteDatabase | undefined;
  private sessions = new InMemoryAuthSessionStore(null);
  private storage: SessionStorage | undefined;
  private schema: SqliteSchema | undefined;
  private openAttempts = 0;

  private loadedProgress: PlayerProgress | null | undefined;
  private fitLevels: readonly LevelDefinition[] = [];
  private linesLevels: readonly LevelDefinition[] = [];
  private resolvedSeed: SeedConfig | null | undefined;
  private firstReplaceChanged: boolean | undefined;
  private secondReplaceChanged: boolean | undefined;
  private queuedScoresCount: number | undefined;
  private loadedLanguage: string | null | undefined;
  private loadedAudio: AudioSettings | null | undefined;
  private unconfirmedLogout: Either<Error, LogoutResult> | undefined;
  private confirmedLogout: Either<Error, LogoutResult> | undefined;
  private cleanLogout: Either<Error, LogoutResult> | undefined;
  private firstErrorMessage: string | undefined;

  givenTheBrowserCannotOpenOpfs(
    message = 'Backend does not support this operation',
  ): this {
    this.openErrors = [new Error(message)];
    return this;
  }

  givenTheFirstOpenFailsWith(message: string): this {
    this.openErrors = [new Error(message)];
    return this;
  }

  givenThePlayerIsLoggedIn(): this {
    this.sessions = new InMemoryAuthSessionStore(AuthSessionMother.aPlayer());
    return this;
  }

  async whenScoresSettingsAndLogoutRunInSessionOnlyMode(): Promise<void> {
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
    await storage.pendingScores.add(PendingScoreMother.aScoreOfThePlayer());
    await storage.pendingProgressSyncs.add({
      userId: player.userId,
      gameId: 'hexa-lines',
    });
    await storage.languageSettings.save('es');
    await storage.audioSettings.save(SAMPLE_AUDIO);

    this.queuedScoresCount = (await storage.pendingScores.list()).length;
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
    await storage.progress.save(
      PlayerProgressMother.aPlayerProgress({
        gameId: 'hexa-fit',
        highScore: 500,
      }),
    );
    await storage.levels.append([
      LevelBuilder.fromData(LevelDataMother.aLevelData()),
    ]);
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
  }

  async whenReadingLevelsTwiceAfterFirstFailure(): Promise<void> {
    const storage = this.buildStorage({ failEveryOpen: false });
    try {
      await storage.levels.findByGame('hexa-fit');
    } catch (error) {
      this.firstErrorMessage =
        error instanceof Error ? error.message : String(error);
    }
    this.fitLevels = await storage.levels.findByGame('hexa-fit');
  }

  async whenProgressScoreAndLanguageAreSavedToDatabase(): Promise<void> {
    const storage = this.buildStorage({ failEveryOpen: false });
    await storage.progress.save(
      PlayerProgressMother.aPlayerProgress({
        gameId: 'hexa-sort',
        highScore: 810,
      }),
    );
    await storage.pendingScores.add(PendingScoreMother.aScoreOfThePlayer());
    await storage.languageSettings.save('es');

    const schema = this.ensureSchema();
    this.loadedProgress = await new SqliteProgressRepository(schema).findByGame(
      'hexa-sort',
    );
    this.queuedScoresCount = (
      await new SqlitePendingScoreStore(schema).list()
    ).length;
    this.loadedLanguage = await new SqliteSettingsStore(schema).load();
  }

  async thenTheAccountDataAndSessionAreClearedAfterConfirming(): Promise<void> {
    expect(this.queuedScoresCount).toBe(1);
    expect(this.loadedLanguage).toBe('es');
    expect(this.loadedAudio).toEqual(SAMPLE_AUDIO);
    expect(this.unconfirmedLogout?.isRight()).toBe(true);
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

  thenTheSessionProgressLevelsAndSeedsAreKept(): void {
    expect(this.loadedProgress).toEqual(
      PlayerProgressMother.aPlayerProgress({
        gameId: 'hexa-fit',
        highScore: 500,
      }),
    );
    expect(this.fitLevels).toHaveLength(1);
    expect(this.fitLevels[0]?.id).toBe('level-1');
    expect(this.linesLevels).toEqual([]);
    expect(this.resolvedSeed).toEqual(FIXED_SEED);
    expect(this.firstReplaceChanged).toBe(true);
    expect(this.secondReplaceChanged).toBe(false);
    expect(this.ensureStorage().sessionOnly()).toBe(true);
  }

  thenTheErrorPropagatedAndOpenWasRetried(expectedMessage: string): void {
    expect(this.firstErrorMessage).toBe(expectedMessage);
    expect(this.fitLevels).toEqual([]);
    expect(this.openAttempts).toBe(2);
    expect(this.ensureStorage().sessionOnly()).toBe(false);
  }

  thenTheRealDatabasePersistsEverything(): void {
    expect(this.loadedProgress).toEqual(
      PlayerProgressMother.aPlayerProgress({
        gameId: 'hexa-sort',
        highScore: 810,
      }),
    );
    expect(this.queuedScoresCount).toBe(1);
    expect(this.loadedLanguage).toBe('es');
    expect(this.ensureStorage().sessionOnly()).toBe(false);
  }

  cleanUp(): void {
    this.realDb?.close();
    this.realDb = undefined;
  }

  private buildStorage(options: {
    readonly failEveryOpen: boolean;
  }): SessionStorage {
    const firstError = this.openErrors[0];
    let db: ISqlDatabase;
    if (options.failEveryOpen) {
      db = new UnopenableSqlDatabase(
        firstError ?? new Error('Backend does not support this operation'),
      );
    } else {
      this.realDb = new NodeSqliteDatabase();
      db =
        firstError === undefined
          ? this.realDb
          : new FailOnceSqlDatabase(this.realDb, firstError);
    }

    const schema = new SqliteSchema(db);
    this.schema = schema;
    const storage = createSessionStorage({
      open: async () => {
        this.openAttempts += 1;
        await schema.open();
      },
      persisted: {
        progress: new SqliteProgressRepository(schema),
        levels: new SqliteLevelStore(schema),
        seedConfigs: new SqliteSeedConfigStore(schema),
        pendingScores: new SqlitePendingScoreStore(schema),
        pendingProgressSyncs: new SqlitePendingProgressSyncStore(schema),
        languageSettings: new SqliteSettingsStore(schema),
        audioSettings: new SqliteAudioSettingsStore(schema),
      },
      web: true,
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

describe('createSessionStorage', () => {
  let api: SessionStorageTestAPI;

  beforeEach(() => {
    api = new SessionStorageTestAPI();
  });

  afterEach(() => {
    api.cleanUp();
  });

  it('should_queue_scores_keep_settings_and_clear_account_data_on_logout_when_database_cannot_open_on_web', async () => {
    // Given: web OPFS cannot open SQLite handles, and the player is logged in.
    api.givenTheBrowserCannotOpenOpfs().givenThePlayerIsLoggedIn();

    // When
    await api.whenScoresSettingsAndLogoutRunInSessionOnlyMode();

    // Then
    await api.thenTheAccountDataAndSessionAreClearedAfterConfirming();
  });

  it('should_keep_progress_levels_and_seeds_for_the_session_and_report_session_only_when_opfs_fails', async () => {
    // Given
    api.givenTheBrowserCannotOpenOpfs('AccessHandlePoolVFS unavailable');

    // When
    await api.whenProgressLevelsAndSeedsAreStored();

    // Then
    api.thenTheSessionProgressLevelsAndSeedsAreKept();
  });

  it('should_retry_opening_and_propagate_error_when_failure_is_not_a_recognized_storage_backend_error', async () => {
    // Given
    api.givenTheFirstOpenFailsWith('migration failed');

    // When
    await api.whenReadingLevelsTwiceAfterFirstFailure();

    // Then
    api.thenTheErrorPropagatedAndOpenWasRetried('migration failed');
  });

  it('should_use_persisted_sqlite_stores_and_keep_session_only_false_when_database_opens', async () => {
    // Given: the SQLite database opens normally.

    // When
    await api.whenProgressScoreAndLanguageAreSavedToDatabase();

    // Then
    api.thenTheRealDatabasePersistsEverything();
  });
});
