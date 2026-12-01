import type { SeedSettingsEntry } from '@application/ports/admin-seed-config-repository';
import type { ISeedConfigRepository } from '@application/ports/seed-config-repository';
import type { ISeedConfigStore } from '@application/ports/seed-config-store';
import type { SeedConfig } from '@domain/content/seed-config';
import type { GameId } from '@domain/progress/player-progress';

import {
  nullableIntegerColumn,
  nullableIntegerValue,
  textColumn,
} from './sql-row';
import type { SqliteSchema } from './sqlite-schema';

/** SQLite primary keys cannot hold NULL: a per-variant entry uses ''. */
const VARIANT_WIDE = '';

/**
 * Adapter: the last downloaded seed configuration (CU-15 step 5) on the local
 * SQLite database (D-06). Starting a game reads it, so a game started
 * offline uses the last configuration; with none stored the answer is
 * `null` and the game uses the default random mode (RN-05, CU-01 A3).
 */
export class SqliteSeedConfigStore
  implements ISeedConfigStore, ISeedConfigRepository
{
  constructor(private readonly schema: SqliteSchema) {}

  async replace(
    gameId: GameId,
    entries: readonly SeedSettingsEntry[],
  ): Promise<boolean> {
    const db = await this.schema.open();
    const rows = entries.map(({ levelId, config }) => ({
      levelId: levelId ?? VARIANT_WIDE,
      mode: config.mode,
      value: nullableIntegerValue(
        config.mode === 'fixed' ? config.value : null,
        'value',
      ),
    }));
    const stored = await db.all(
      'SELECT level_id, mode, value FROM seed_configs WHERE game_id = ? ORDER BY level_id',
      [gameId],
    );
    const before = stored
      .map((row) =>
        key(
          textColumn(row, 'level_id'),
          textColumn(row, 'mode'),
          nullableIntegerColumn(row, 'value'),
        ),
      )
      .join('|');
    const after = rows
      .map((row) => key(row.levelId, row.mode, row.value))
      .sort()
      .join('|');
    if (before === after) return false;
    await db.transaction(async (tx) => {
      await tx.run('DELETE FROM seed_configs WHERE game_id = ?', [gameId]);
      for (const row of rows) {
        await tx.run(
          `INSERT INTO seed_configs (game_id, level_id, mode, value)
             VALUES (?, ?, ?, ?)
             ON CONFLICT (game_id, level_id) DO UPDATE
               SET mode = excluded.mode, value = excluded.value`,
          [gameId, row.levelId, row.mode, row.value],
        );
      }
    });
    return true;
  }

  async findSeedConfig(
    gameId: GameId,
    levelId?: string,
  ): Promise<SeedConfig | null> {
    const db = await this.schema.open();
    const [row] = await db.all(
      'SELECT mode, value FROM seed_configs WHERE game_id = ? AND level_id = ?',
      [gameId, levelId ?? VARIANT_WIDE],
    );
    if (row === undefined) return null;
    const mode = textColumn(row, 'mode');
    const value = nullableIntegerColumn(row, 'value');
    if (mode === 'random' && value === null) return { mode: 'random' };
    if (mode === 'fixed' && value !== null) return { mode: 'fixed', value };
    // Like the other stores: corrupt data is an error, never a made-up default.
    throw new Error('The stored seed configuration is corrupt');
  }
}

/** One stored entry as text, to compare a download with what is stored. */
function key(levelId: string, mode: string, value: number | null): string {
  return `${levelId}\u0000${mode}\u0000${value ?? ''}`;
}
