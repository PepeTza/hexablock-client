import type { IAccountLocalData } from '@application/ports/account-local-data';
import type { SeedSettingsEntry } from '@application/ports/admin-seed-config-repository';
import type { IAudioSettingsStore } from '@application/ports/audio-settings-store';
import type { IBoardConfigStore } from '@application/ports/board-config-store';
import type { IHapticsSettingStore } from '@application/ports/haptics-setting-store';
import type { ILanguageSettingStore } from '@application/ports/language-setting-store';
import type { ILevelRepository } from '@application/ports/level-repository';
import type { ILevelStore } from '@application/ports/level-store';
import type {
  IPendingProgressSyncStore,
  PendingProgressSync,
} from '@application/ports/pending-progress-sync-store';
import type {
  IPendingScoreStore,
  PendingScore,
} from '@application/ports/pending-score-store';
import type { IProgressRepository } from '@application/ports/progress-repository';
import type { ISeedConfigRepository } from '@application/ports/seed-config-repository';
import type { ISeedConfigStore } from '@application/ports/seed-config-store';
import type { LevelDefinition } from '@domain/content/level-definition';
import type { SeedConfig } from '@domain/content/seed-config';
import type { GameId, PlayerProgress } from '@domain/progress/player-progress';
import type { AudioSettings } from '@domain/settings/audio-settings';
import type { Language } from '@domain/settings/language';

/**
 * Case-insensitive error fragments indicating a browser cannot open persistent
 * OPFS / SQLite file handles (for example WebKit private browsing or
 * unsupported VFS backends), kept as data so new wordings can be added cleanly.
 */
export const SESSION_ONLY_STORAGE_ERRORS: readonly string[] = [
  'backend does not support this operation',
  'unknown transient reason',
  'createsyncaccesshandle',
  'accesshandlepoolvfs',
  'storage.getdirectory',
];

/** Returns `true` when `error` matches a recognized session-only fallback cause. */
export function isSessionOnlyStorageError(error: unknown): boolean {
  const message = String(error).toLowerCase();
  return SESSION_ONLY_STORAGE_ERRORS.some((fragment) =>
    message.includes(fragment),
  );
}

/** Persistent SQLite store adapters wrapped for session-only web fallback. */
export interface PersistedLocalStores {
  readonly progress: IProgressRepository & IAccountLocalData;
  readonly levels: ILevelStore &
    Pick<ILevelRepository<LevelDefinition>, 'findByGame'>;
  readonly seedConfigs: ISeedConfigStore & ISeedConfigRepository;
  readonly boardConfigs: IBoardConfigStore;
  readonly pendingScores: IPendingScoreStore & IAccountLocalData;
  readonly pendingProgressSyncs: IPendingProgressSyncStore & IAccountLocalData;
  readonly languageSettings: ILanguageSettingStore;
  readonly audioSettings: IAudioSettingsStore;
  readonly hapticsSettings: IHapticsSettingStore;
}

/** Options to build `createSessionStorage`. */
export interface SessionStorageOptions {
  readonly open: () => Promise<unknown>;
  readonly persisted: PersistedLocalStores;
  readonly web: boolean;
}

/** Local stores plus a flag reporting whether storage is session-only. */
export interface SessionStorage extends PersistedLocalStores {
  readonly sessionOnly: () => boolean;
}

type SessionGate = () => Promise<boolean>;

/**
 * Selects persistent SQLite or a coherent in-memory session fallback for every
 * local store (D-24, RN-42). Once a recognized OPFS/WebKit open failure puts
 * the session in memory, all eight stores use session memory so progress,
 * outboxes, downloaded levels, seeds, board configs, settings and `LogoutUseCase` keep working.
 */
export function createSessionStorage({
  open,
  persisted,
  web,
}: SessionStorageOptions): SessionStorage {
  let temporary = false;
  let opening: Promise<void> | undefined;

  async function selectStore(): Promise<void> {
    try {
      await open();
    } catch (error) {
      if (!isSessionOnlyStorageError(error)) {
        opening = undefined;
        throw error;
      }
      temporary = true;
    }
  }

  async function sessionOnly(): Promise<boolean> {
    if (!web) return false;
    opening ??= selectStore();
    await opening;
    return temporary;
  }

  return {
    progress: createProgressStore(sessionOnly, persisted.progress),
    levels: createLevelStore(sessionOnly, persisted.levels),
    seedConfigs: createSeedConfigStore(sessionOnly, persisted.seedConfigs),
    boardConfigs: createBoardConfigStore(sessionOnly, persisted.boardConfigs),
    pendingScores: createPendingScoreStore(
      sessionOnly,
      persisted.pendingScores,
    ),
    pendingProgressSyncs: createPendingSyncStore(
      sessionOnly,
      persisted.pendingProgressSyncs,
    ),
    languageSettings: createLanguageStore(
      sessionOnly,
      persisted.languageSettings,
    ),
    audioSettings: createAudioStore(sessionOnly, persisted.audioSettings),
    hapticsSettings: createHapticsStore(sessionOnly, persisted.hapticsSettings),
    sessionOnly: () => temporary,
  };
}

function createProgressStore(
  sessionOnly: SessionGate,
  persisted: PersistedLocalStores['progress'],
): PersistedLocalStores['progress'] {
  const records = new Map<GameId, PlayerProgress>();
  return {
    async findByGame(gameId) {
      return (await sessionOnly())
        ? (records.get(gameId) ?? null)
        : persisted.findByGame(gameId);
    },
    async save(record) {
      if (await sessionOnly()) records.set(record.gameId, record);
      else await persisted.save(record);
    },
    async countUnsent(userId) {
      return (await sessionOnly()) ? 0 : persisted.countUnsent(userId);
    },
    async erase(userId) {
      if (await sessionOnly()) records.clear();
      else await persisted.erase(userId);
    },
  };
}

function createLevelStore(
  sessionOnly: SessionGate,
  persisted: PersistedLocalStores['levels'],
): PersistedLocalStores['levels'] {
  const byGame = new Map<GameId, LevelDefinition[]>();
  return {
    async findByGame(gameId) {
      if (!(await sessionOnly())) return persisted.findByGame(gameId);
      return [...(byGame.get(gameId) ?? [])].sort((a, b) => a.order - b.order);
    },
    async append(levels) {
      if (!(await sessionOnly())) {
        await persisted.append(levels);
        return;
      }
      for (const level of levels) {
        const list = byGame.get(level.gameId) ?? [];
        if (!list.some((existing) => existing.id === level.id)) {
          list.push(level);
          byGame.set(level.gameId, list);
        }
      }
    },
  };
}

function createSeedConfigStore(
  sessionOnly: SessionGate,
  persisted: PersistedLocalStores['seedConfigs'],
): PersistedLocalStores['seedConfigs'] {
  const byGame = new Map<GameId, readonly SeedSettingsEntry[]>();
  return {
    async replace(gameId, entries) {
      if (!(await sessionOnly())) return persisted.replace(gameId, entries);
      const before = canonicalSeedEntries(byGame.get(gameId) ?? []);
      const after = canonicalSeedEntries(entries);
      if (before === after) return false;
      byGame.set(
        gameId,
        entries.map((entry) => ({ ...entry })),
      );
      return true;
    },
    async findSeedConfig(gameId, levelId): Promise<SeedConfig | null> {
      if (!(await sessionOnly())) {
        return persisted.findSeedConfig(gameId, levelId);
      }
      const target = levelId ?? '';
      const found = (byGame.get(gameId) ?? []).find(
        (entry) => (entry.levelId ?? '') === target,
      );
      return found === undefined ? null : found.config;
    },
  };
}

function canonicalSeedEntries(entries: readonly SeedSettingsEntry[]): string {
  return entries
    .map((entry) => {
      const level = entry.levelId ?? '';
      const value = entry.config.mode === 'fixed' ? entry.config.value : '';
      return `${level}\u0000${entry.config.mode}\u0000${value}`;
    })
    .sort()
    .join('|');
}

function createPendingScoreStore(
  sessionOnly: SessionGate,
  persisted: PersistedLocalStores['pendingScores'],
): PersistedLocalStores['pendingScores'] {
  const bySession = new Map<string, PendingScore>();
  return {
    async add(score) {
      if (!(await sessionOnly())) {
        await persisted.add(score);
        return;
      }
      if (!bySession.has(score.sessionId)) {
        bySession.set(score.sessionId, score);
      }
    },
    async list() {
      return (await sessionOnly()) ? [...bySession.values()] : persisted.list();
    },
    async remove(sessionId) {
      if (await sessionOnly()) bySession.delete(sessionId);
      else await persisted.remove(sessionId);
    },
    async countUnsent(userId) {
      if (!(await sessionOnly())) return persisted.countUnsent(userId);
      return [...bySession.values()].filter((item) => item.userId === userId)
        .length;
    },
    async erase(userId) {
      if (!(await sessionOnly())) {
        await persisted.erase(userId);
        return;
      }
      for (const [sessionId, item] of bySession.entries()) {
        if (item.userId === userId) bySession.delete(sessionId);
      }
    },
  };
}

function syncKey(entry: PendingProgressSync): string {
  return `${entry.userId}\u0000${entry.gameId}`;
}

function createPendingSyncStore(
  sessionOnly: SessionGate,
  persisted: PersistedLocalStores['pendingProgressSyncs'],
): PersistedLocalStores['pendingProgressSyncs'] {
  const byKey = new Map<string, PendingProgressSync>();
  return {
    async add(entry) {
      if (!(await sessionOnly())) {
        await persisted.add(entry);
        return;
      }
      const key = syncKey(entry);
      if (!byKey.has(key)) byKey.set(key, entry);
    },
    async list() {
      return (await sessionOnly()) ? [...byKey.values()] : persisted.list();
    },
    async remove(entry) {
      if (await sessionOnly()) byKey.delete(syncKey(entry));
      else await persisted.remove(entry);
    },
    async countUnsent(userId) {
      if (!(await sessionOnly())) return persisted.countUnsent(userId);
      return [...byKey.values()].filter((item) => item.userId === userId)
        .length;
    },
    async erase(userId) {
      if (!(await sessionOnly())) {
        await persisted.erase(userId);
        return;
      }
      for (const [key, item] of byKey.entries()) {
        if (item.userId === userId) byKey.delete(key);
      }
    },
  };
}

function createBoardConfigStore(
  sessionOnly: SessionGate,
  persisted: IBoardConfigStore,
): IBoardConfigStore {
  const byGame = new Map<GameId, number>();
  return {
    async read(gameId) {
      if (!(await sessionOnly())) return persisted.read(gameId);
      return byGame.get(gameId) ?? null;
    },
    async replace(gameId, radius) {
      if (!(await sessionOnly())) return persisted.replace(gameId, radius);
      if (byGame.get(gameId) === radius) return false;
      byGame.set(gameId, radius);
      return true;
    },
  };
}

function createLanguageStore(
  sessionOnly: SessionGate,
  persisted: ILanguageSettingStore,
): ILanguageSettingStore {
  let stored: Language | null = null;
  return {
    async load() {
      return (await sessionOnly()) ? stored : persisted.load();
    },
    async save(language) {
      if (await sessionOnly()) stored = language;
      else await persisted.save(language);
    },
  };
}

function createAudioStore(
  sessionOnly: SessionGate,
  persisted: IAudioSettingsStore,
): IAudioSettingsStore {
  let stored: AudioSettings | null = null;
  return {
    async load() {
      return (await sessionOnly()) ? stored : persisted.load();
    },
    async save(settings) {
      if (await sessionOnly()) stored = settings;
      else await persisted.save(settings);
    },
  };
}

function createHapticsStore(
  sessionOnly: SessionGate,
  persisted: IHapticsSettingStore,
): IHapticsSettingStore {
  let stored: boolean | null = null;
  return {
    async load() {
      return (await sessionOnly()) ? stored : persisted.load();
    },
    async save(enabled) {
      if (await sessionOnly()) stored = enabled;
      else await persisted.save(enabled);
    },
  };
}
