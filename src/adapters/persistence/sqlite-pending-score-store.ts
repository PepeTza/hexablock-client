import type {
  IPendingScoreStore,
  PendingScore,
} from '@application/ports/pending-score-store';

import type { SqlRow } from './sql-database';
import {
  integerColumn,
  integerValue,
  nullableIntegerColumn,
  nullableIntegerValue,
  nullableTextColumn,
  textColumn,
} from './sql-row';
import type { SqliteSchema } from './sqlite-schema';

/**
 * Adapter: the outbox of scores not sent yet (CU-13) on the local SQLite
 * database (D-06), so a score finished offline is still sent after the app
 * is closed and opened again.
 */
export class SqlitePendingScoreStore implements IPendingScoreStore {
  constructor(private readonly schema: SqliteSchema) {}

  async add(score: PendingScore): Promise<void> {
    const db = await this.schema.open();
    await db.run(
      `INSERT INTO pending_scores
         (session_id, user_id, game_id, level_id, score, seed, move_count,
          duration_ms, finished_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (session_id) DO NOTHING`,
      [
        score.sessionId,
        score.userId,
        score.gameId,
        score.levelId,
        integerValue(score.score, 'score'),
        nullableIntegerValue(score.seed, 'seed'),
        integerValue(score.moveCount, 'moveCount'),
        integerValue(score.durationMs, 'durationMs'),
        integerValue(score.finishedAt, 'finishedAt'),
      ],
    );
  }

  /** In the order they were queued: SQLite numbers rows as they come in. */
  async list(): Promise<readonly PendingScore[]> {
    const db = await this.schema.open();
    const rows = await db.all('SELECT * FROM pending_scores ORDER BY rowid');
    return rows.map(toPendingScore);
  }

  async remove(sessionId: string): Promise<void> {
    const db = await this.schema.open();
    await db.run('DELETE FROM pending_scores WHERE session_id = ?', [
      sessionId,
    ]);
  }
}

function toPendingScore(row: SqlRow): PendingScore {
  return {
    sessionId: textColumn(row, 'session_id'),
    userId: textColumn(row, 'user_id'),
    gameId: textColumn(row, 'game_id'),
    levelId: nullableTextColumn(row, 'level_id'),
    score: integerColumn(row, 'score'),
    seed: nullableIntegerColumn(row, 'seed'),
    moveCount: integerColumn(row, 'move_count'),
    durationMs: integerColumn(row, 'duration_ms'),
    finishedAt: integerColumn(row, 'finished_at'),
  };
}
