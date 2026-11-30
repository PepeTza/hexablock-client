import type {
  ILeaderboardApi,
  LeaderboardEntry,
  LeaderboardFetchResult,
  LeaderboardPosition,
  LeaderboardQuery,
  LeaderboardTable,
} from '@application/ports/leaderboard-api';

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
  constructor(
    private readonly baseUrl: string,
    private readonly request: (
      url: string,
      init?: RequestInit,
    ) => Promise<Response> = (url, init) => fetch(url, init),
    private readonly timeoutMs = 10000,
  ) {}

  async fetch(
    query: LeaderboardQuery,
    accessToken: string,
  ): Promise<LeaderboardFetchResult> {
    const controller = new AbortController();
    const deadline = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.request(this.urlOf(query), {
        method: 'GET',
        headers: { Authorization: 'Bearer ' + accessToken },
        signal: controller.signal,
      });
      if (response.status === 401) return { status: 'unauthorized' };
      if (response.status === 400 || response.status === 404)
        return { status: 'not-found' };
      if (!response.ok) return { status: 'unavailable' };
      const body: unknown = await response.json().catch(() => null);
      const table = fromContract(body);
      return table === null
        ? { status: 'unavailable' }
        : { status: 'ok', table };
    } catch {
      return { status: 'unavailable' };
    } finally {
      clearTimeout(deadline);
    }
  }

  private urlOf({ gameId, levelId }: LeaderboardQuery): string {
    const path =
      this.baseUrl.replace(/\/$/, '') +
      '/leaderboard/' +
      encodeURIComponent(gameId);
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

function entryFromContract(value: unknown): LeaderboardEntry | null {
  if (!isRecord(value)) return null;
  const { rank, username, score, achievedAt } = value;
  const achieved = parseDate(achievedAt);
  if (
    typeof rank !== 'number' ||
    typeof username !== 'string' ||
    typeof score !== 'number' ||
    achieved === null
  )
    return null;
  return { rank, username, score, achievedAt: achieved };
}

function positionFromContract(value: unknown): LeaderboardPosition | null {
  if (!isRecord(value)) return null;
  const { rank, score } = value;
  if (typeof rank !== 'number' || typeof score !== 'number') return null;
  return { rank, score };
}

function parseDate(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : time;
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
