import type {
  ILeaderboardApi,
  LeaderboardEntry,
  LeaderboardFetchResult,
  LeaderboardPosition,
  LeaderboardQuery,
  LeaderboardTable,
} from '@application/ports/leaderboard-api';
import { isRecord } from '@domain/engine/guards/type-guards';

import type { HttpClient } from './http-client';

/**
 * Adapter for the API's `GET /leaderboard/{gameId}?levelId=`
 * (`api-contracts.md` §5, CU-14) and the translator between the two shapes
 * (Anti-Corruption Layer): ISO dates become epoch milliseconds, and every
 * field is checked, so an answer that cannot be read is `unavailable`, never
 * trusted. `401` is `unauthorized`; `400` and `404` (a level that is not
 * valid for the game or does not exist) are `not-found`. The server's
 * messages are never read (decision 22).
 */
export class HttpLeaderboardApi implements ILeaderboardApi {
  constructor(private readonly client: HttpClient) {}

  async fetch(
    query: LeaderboardQuery,
    accessToken: string,
  ): Promise<LeaderboardFetchResult> {
    const answer = await this.client.send({
      method: 'GET',
      path: this.pathOf(query),
      accessToken,
    });
    if (answer.kind === 'unreachable') return { status: 'unavailable' };
    if (answer.status === 401) return { status: 'unauthorized' };
    if (answer.status === 400 || answer.status === 404)
      return { status: 'not-found' };
    if (!answer.ok) return { status: 'unavailable' };
    const table = fromContract(answer.body);
    return table === null ? { status: 'unavailable' } : { status: 'ok', table };
  }

  private pathOf({ gameId, levelId }: LeaderboardQuery): string {
    const path = '/leaderboard/' + encodeURIComponent(gameId);
    return levelId === null
      ? path
      : path + '?levelId=' + encodeURIComponent(levelId);
  }
}

function fromContract(value: unknown): LeaderboardTable | null {
  if (!isRecord(value)) return null;
  const { gameId, levelId, entries, me, generatedAt } = value;
  const generated = parseDate(generatedAt);
  if (
    typeof gameId !== 'string' ||
    (levelId !== null && typeof levelId !== 'string') ||
    !Array.isArray(entries) ||
    generated === null
  )
    return null;
  const rows: LeaderboardEntry[] = [];
  for (const item of entries) {
    const row = entryFromContract(item);
    if (row === null) return null;
    rows.push(row);
  }
  const position = me === null ? null : positionFromContract(me);
  if (me !== null && position === null) return null;
  return {
    gameId,
    levelId,
    entries: rows,
    me: position,
    generatedAt: generated,
  };
}

function isInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value);
}

function entryFromContract(value: unknown): LeaderboardEntry | null {
  if (!isRecord(value)) return null;
  const { rank, username, score, achievedAt } = value;
  const achieved = parseDate(achievedAt);
  if (
    !isInteger(rank) ||
    typeof username !== 'string' ||
    !isInteger(score) ||
    achieved === null
  )
    return null;
  return { rank, username, score, achievedAt: achieved };
}

function positionFromContract(value: unknown): LeaderboardPosition | null {
  if (!isRecord(value)) return null;
  const { rank, score } = value;
  if (!isInteger(rank) || !isInteger(score)) return null;
  return { rank, score };
}

function parseDate(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : time;
}
