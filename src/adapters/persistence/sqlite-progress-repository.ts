import type { IProgressRepository } from '@application/ports/progress-repository';
import type {
  GameId,
  LevelProgressEntry,
  PlayerProgress,
} from '@domain/progress/player-progress';

import {
  booleanColumn,
  integerColumn,
  integerValue,
  nullableIntegerColumn,
  textColumn,
} from './sql-row';
import type { SqliteSchema } from './sqlite-schema';

/** How the domain writes "this variant has no stars" (Hexa Sort). */
const NO_STARS = 0;

/**
 * A completed level always earns at least one star where stars exist
 * (RN-18, RN-19), so a completed level with none belongs to a variant
 * without stars: storage keeps NULL for it, like the API contract, while the
 * domain keeps 0.
 */
function storedStars(level: LevelProgressEntry): number | null {
  const stars = integerValue(level.stars, 'stars');
  return level.completed && stars === NO_STARS ? null : stars;
}

/**
 * Adapter: `IProgressRepository` on the local SQLite database (D-06, RF-20,
 * HU29), so progress survives closing the app and works offline. A variant
 * is one row of `progress`; each level played is one row of `level_progress`.
 */
export class SqliteProgressRepository implements IProgressRepository {
  constructor(private readonly schema: SqliteSchema) {}

  async findByGame(gameId: GameId): Promise<PlayerProgress | null> {
    const db = await this.schema.open();
    const [game] = await db.all(
      'SELECT high_score FROM progress WHERE game_id = ?',
      [gameId],
    );
    if (game === undefined) {
      return null;
    }
    const rows = await db.all(
      `SELECT level_id, completed, best_score, stars
         FROM level_progress WHERE game_id = ? ORDER BY level_id`,
      [gameId],
    );
    const levels: Record<string, LevelProgressEntry> = {};
    for (const row of rows) {
      levels[textColumn(row, 'level_id')] = {
        completed: booleanColumn(row, 'completed'),
        bestScore: integerColumn(row, 'best_score'),
        stars: nullableIntegerColumn(row, 'stars') ?? NO_STARS,
      };
    }
    return { gameId, highScore: integerColumn(game, 'high_score'), levels };
  }

  /**
   * Replaces the saved progress of the variant in one transaction: the old
   * level rows go and the new ones come in together, or nothing changes.
   */
  async save(progress: PlayerProgress): Promise<void> {
    const db = await this.schema.open();
    await db.transaction(async (tx) => {
      await tx.run(
        `INSERT INTO progress (game_id, high_score) VALUES (?, ?)
           ON CONFLICT (game_id) DO UPDATE SET high_score = excluded.high_score`,
        [progress.gameId, integerValue(progress.highScore, 'highScore')],
      );
      await tx.run('DELETE FROM level_progress WHERE game_id = ?', [
        progress.gameId,
      ]);
      for (const [levelId, level] of Object.entries(progress.levels)) {
        await tx.run(
          `INSERT INTO level_progress
             (game_id, level_id, completed, best_score, stars)
             VALUES (?, ?, ?, ?, ?)`,
          [
            progress.gameId,
            levelId,
            level.completed ? 1 : 0,
            integerValue(level.bestScore, 'bestScore'),
            storedStars(level),
          ],
        );
      }
    });
  }
}
