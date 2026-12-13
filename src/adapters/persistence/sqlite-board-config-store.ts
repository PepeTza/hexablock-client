import type { IBoardConfigStore } from '@application/ports/board-config-store';
import { isBoardRadius } from '@domain/content/board-config';
import type { GameId } from '@domain/progress/player-progress';

import { textColumn } from './sql-row';
import type { SqliteSchema } from './sqlite-schema';

const UPSERT_SETTING_SQL = `INSERT INTO settings (key, value) VALUES (?, ?)
  ON CONFLICT (key) DO UPDATE SET value = excluded.value`;

function keyOf(gameId: GameId): string {
  return `board-config:${gameId}`;
}

/**
 * Adapter: the board radius of each game on the local SQLite database
 * (#348), one row of the `settings` key-value table per game, so no schema
 * change is needed. A stored value that is not a valid radius is corrupt
 * data and throws, like the other stores; the caller decides the fallback.
 */
export class SqliteBoardConfigStore implements IBoardConfigStore {
  constructor(private readonly schema: SqliteSchema) {}

  async read(gameId: GameId): Promise<number | null> {
    const stored = await this.storedText(gameId);
    if (stored === null) return null;
    const radius = Number(stored);
    if (!isBoardRadius(radius))
      throw new Error(`Corrupt local data in setting "${keyOf(gameId)}"`);
    return radius;
  }

  /** Compares the stored text, so a corrupt row is overwritten, not thrown. */
  async replace(gameId: GameId, radius: number): Promise<boolean> {
    const value = String(radius);
    if ((await this.storedText(gameId)) === value) return false;
    const db = await this.schema.open();
    await db.run(UPSERT_SETTING_SQL, [keyOf(gameId), value]);
    return true;
  }

  private async storedText(gameId: GameId): Promise<string | null> {
    const db = await this.schema.open();
    const [row] = await db.all('SELECT value FROM settings WHERE key = ?', [
      keyOf(gameId),
    ]);
    return row === undefined ? null : textColumn(row, 'value');
  }
}
