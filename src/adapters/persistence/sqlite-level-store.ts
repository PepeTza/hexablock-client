import type { ILevelRepository } from '@application/ports/level-repository';
import type { ILevelStore } from '@application/ports/level-store';
import { LevelBuilder } from '@domain/content/level-builder';
import type { LevelDefinition } from '@domain/content/level-definition';
import type { GameId } from '@domain/progress/player-progress';

import type { SqlRow } from './sql-database';
import { integerColumn, integerValue, textColumn } from './sql-row';
import type { SqliteSchema } from './sqlite-schema';

/**
 * Adapter: the levels downloaded from the server (CU-15) on the local SQLite
 * database (D-06), the phone's copy that is played offline (RN-38). Each row
 * is rebuilt with the `LevelBuilder` when read, so a corrupt row fails
 * instead of reaching a game. It also answers `ILevelRepository`, so level
 * selection can list them.
 */
export class SqliteLevelStore implements ILevelStore, ILevelRepository {
  constructor(private readonly schema: SqliteSchema) {}

  async findByGame(gameId: GameId): Promise<readonly LevelDefinition[]> {
    const db = await this.schema.open();
    const rows = await db.all(
      'SELECT * FROM levels WHERE game_id = ? ORDER BY level_order',
      [gameId],
    );
    return rows.map(toLevel);
  }

  async findById(
    gameId: GameId,
    levelId: string,
  ): Promise<LevelDefinition | null> {
    const db = await this.schema.open();
    const [row] = await db.all(
      'SELECT * FROM levels WHERE game_id = ? AND id = ?',
      [gameId, levelId],
    );
    return row === undefined ? null : toLevel(row);
  }

  /** In one transaction: either every level of the download is kept or none. */
  async append(levels: readonly LevelDefinition[]): Promise<void> {
    const db = await this.schema.open();
    await db.transaction(async (tx) => {
      for (const level of levels) {
        await tx.run(
          `INSERT INTO levels
             (id, game_id, level_order, schema_version, published_at, spec)
             VALUES (?, ?, ?, ?, ?, ?)
             ON CONFLICT (id) DO NOTHING`,
          [
            level.id,
            level.gameId,
            integerValue(level.order, 'order'),
            integerValue(level.schemaVersion, 'schemaVersion'),
            level.publishedAt,
            JSON.stringify(level.spec),
          ],
        );
      }
    });
  }
}

function toLevel(row: SqlRow): LevelDefinition {
  const spec: unknown = JSON.parse(textColumn(row, 'spec'));
  return LevelBuilder.fromData({
    id: textColumn(row, 'id'),
    gameId: textColumn(row, 'game_id'),
    order: integerColumn(row, 'level_order'),
    schemaVersion: integerColumn(row, 'schema_version'),
    publishedAt: textColumn(row, 'published_at'),
    spec,
  });
}
