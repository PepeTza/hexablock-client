import type { IAccountLocalData } from '@application/ports/account-local-data';
import type {
  IPendingProgressSyncStore,
  PendingProgressSync,
} from '@application/ports/pending-progress-sync-store';

import { integerColumn, textColumn } from './sql-row';
import type { SqliteSchema } from './sqlite-schema';

/**
 * Adapter: the progress sync outbox (CU-12) on the local SQLite database
 * (D-06), so a variant waiting to be sent survives closing the app. The
 * primary key (account, variant) keeps one entry per pair. It is also account
 * data that logging out erases (RN-42): every entry is still unsent.
 */
export class SqlitePendingProgressSyncStore
  implements IPendingProgressSyncStore, IAccountLocalData
{
  constructor(private readonly schema: SqliteSchema) {}

  async add(entry: PendingProgressSync): Promise<void> {
    const db = await this.schema.open();
    await db.run(
      `INSERT INTO pending_progress_syncs (user_id, game_id) VALUES (?, ?)
         ON CONFLICT (user_id, game_id) DO NOTHING`,
      [entry.userId, entry.gameId],
    );
  }

  /** In the order they were queued. */
  async list(): Promise<readonly PendingProgressSync[]> {
    const db = await this.schema.open();
    const rows = await db.all(
      'SELECT user_id, game_id FROM pending_progress_syncs ORDER BY rowid',
    );
    return rows.map((row) => ({
      userId: textColumn(row, 'user_id'),
      gameId: textColumn(row, 'game_id'),
    }));
  }

  async remove(entry: PendingProgressSync): Promise<void> {
    const db = await this.schema.open();
    await db.run(
      'DELETE FROM pending_progress_syncs WHERE user_id = ? AND game_id = ?',
      [entry.userId, entry.gameId],
    );
  }

  async countUnsent(userId: string): Promise<number> {
    const db = await this.schema.open();
    const [row] = await db.all(
      'SELECT COUNT(*) AS unsent FROM pending_progress_syncs WHERE user_id = ?',
      [userId],
    );
    return row === undefined ? 0 : integerColumn(row, 'unsent');
  }

  async erase(userId: string): Promise<void> {
    const db = await this.schema.open();
    await db.run('DELETE FROM pending_progress_syncs WHERE user_id = ?', [
      userId,
    ]);
  }
}
