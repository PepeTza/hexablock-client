import type { LevelDefinition } from '@domain/content/level-definition';
import type { IAccountLocalData } from '@application/ports/account-local-data';
import type { ILevelRepository } from '@application/ports/level-repository';
import type { IProgressRepository } from '@application/ports/progress-repository';
import type { PlayerProgress } from '@domain/progress/player-progress';

type ProgressStore = IProgressRepository & IAccountLocalData;
type DownloadedLevels = Pick<ILevelRepository<LevelDefinition>, 'findByGame'>;

// Some WebKit storage backends expose OPFS but cannot open SQLite's file
// handles. Select one store per session so a retry never splits progress.
export function createLevelStorage(
  open: () => Promise<unknown>,
  persisted: ProgressStore,
  downloaded: DownloadedLevels,
  web: boolean,
) {
  const records = new Map<string, PlayerProgress>();
  let temporary = false;
  let opening: Promise<void> | undefined;
  async function selectStore() {
    try {
      await open();
    } catch (error) {
      if (
        !/backend does not support this operation|unknown transient reason|createSyncAccessHandle|AccessHandlePoolVFS|storage.getDirectory/i.test(
          String(error),
        )
      ) {
        opening = undefined;
        throw error;
      }
      temporary = true;
    }
  }
  async function sessionOnly() {
    if (!web) return false;
    opening ??= selectStore();
    await opening;
    return temporary;
  }
  const progress: ProgressStore = {
    async findByGame(gameId) {
      return (await sessionOnly())
        ? (records.get(gameId) ?? null)
        : persisted.findByGame(gameId);
    },
    async save(record) {
      if (await sessionOnly()) records.set(record.gameId, record);
      else await persisted.save(record);
    },
    async erase(userId) {
      // SQLite may have recovered since the session switched to memory.
      await persisted.erase(userId);
      records.clear();
    },
    countUnsent: (userId) => persisted.countUnsent(userId),
  };
  const levels: DownloadedLevels = {
    async findByGame(gameId) {
      return (await sessionOnly()) ? [] : downloaded.findByGame(gameId);
    },
  };
  return { progress, levels, sessionOnly: () => temporary };
}
