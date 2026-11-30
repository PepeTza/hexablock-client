import type {
  IProgressApi,
  ProgressPullResult,
  ProgressPushResult,
} from '@application/ports/progress-api';
import type {
  LevelProgressEntry,
  PlayerProgress,
} from '@domain/progress/player-progress';

/** How the domain writes "this variant has no stars" (Hexa Sort). */
const NO_STARS = 0;

/** A level as the API contract writes it (`api-contracts.md` §4). */
interface ContractLevel {
  readonly levelId: string;
  readonly bestScore: number;
  readonly stars: number | null;
}

/**
 * Adapter for the API's progress endpoints (`api-contracts.md` §4,
 * CU-11, CU-12) and the translator between the two shapes (Anti-Corruption
 * Layer), so the domain keeps its own:
 *
 * - `highScore` is the contract's `bestScore`.
 * - The contract lists only completed levels; levels started here stay local.
 * - A completed level always earns at least one star where stars exist
 *   (RN-18, RN-19), so 0 stars is sent as `null` (Hexa Sort) and `null`
 *   comes back as 0.
 *
 * Every answer is checked field by field; one that cannot be read is
 * `retry-later`, never trusted. The server's messages are never read
 * (decision 22).
 */
export class HttpProgressApi implements IProgressApi {
  constructor(
    private readonly baseUrl: string,
    private readonly request: (
      url: string,
      init?: RequestInit,
    ) => Promise<Response> = (url, init) => fetch(url, init),
    private readonly timeoutMs = 10000,
  ) {}

  async push(
    progress: PlayerProgress,
    accessToken: string,
  ): Promise<ProgressPushResult> {
    const answer = await this.send(
      `/progress/${encodeURIComponent(progress.gameId)}`,
      accessToken,
      { method: 'PUT', body: JSON.stringify(toContract(progress)) },
    );
    if (answer === 'unreachable') return { status: 'retry-later' };
    if (answer.status === 400) return { status: 'invalid' };
    if (answer.status === 401) return { status: 'unauthorized' };
    if (!answer.ok) return { status: 'retry-later' };
    const merged = fromContract(answer.body);
    return merged === null || merged.gameId !== progress.gameId
      ? { status: 'retry-later' }
      : { status: 'merged', progress: merged };
  }

  async pull(accessToken: string): Promise<ProgressPullResult> {
    const answer = await this.send('/progress', accessToken, { method: 'GET' });
    if (answer === 'unreachable') return { status: 'retry-later' };
    if (answer.status === 401) return { status: 'unauthorized' };
    if (!answer.ok || !isRecord(answer.body)) return { status: 'retry-later' };
    const list = answer.body.progress;
    if (!Array.isArray(list)) return { status: 'retry-later' };
    const progress: PlayerProgress[] = [];
    for (const item of list) {
      const entry = fromContract(item);
      if (entry === null) return { status: 'retry-later' };
      progress.push(entry);
    }
    return { status: 'ok', progress };
  }

  private async send(
    path: string,
    accessToken: string,
    init: RequestInit,
  ): Promise<
    | { readonly ok: boolean; readonly status: number; readonly body: unknown }
    | 'unreachable'
  > {
    const controller = new AbortController();
    const deadline = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.request(
        this.baseUrl.replace(/\/$/, '') + path,
        {
          ...init,
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer ' + accessToken,
          },
          signal: controller.signal,
        },
      );
      const body: unknown = response.ok
        ? await response.json().catch(() => null)
        : null;
      return { ok: response.ok, status: response.status, body };
    } catch {
      return 'unreachable';
    } finally {
      clearTimeout(deadline);
    }
  }
}

function toContract(progress: PlayerProgress): {
  readonly gameId: string;
  readonly bestScore: number;
  readonly levels: readonly ContractLevel[];
} {
  const levels: ContractLevel[] = [];
  for (const [levelId, level] of Object.entries(progress.levels)) {
    if (!level.completed) continue;
    levels.push({
      levelId,
      bestScore: level.bestScore,
      stars: level.stars === NO_STARS ? null : level.stars,
    });
  }
  return { gameId: progress.gameId, bestScore: progress.highScore, levels };
}

function fromContract(value: unknown): PlayerProgress | null {
  if (!isRecord(value)) return null;
  const { gameId, bestScore, levels } = value;
  if (
    typeof gameId !== 'string' ||
    typeof bestScore !== 'number' ||
    !Array.isArray(levels)
  )
    return null;
  const entries: Record<string, LevelProgressEntry> = {};
  for (const item of levels) {
    if (!isRecord(item)) return null;
    const { levelId, bestScore: levelScore, stars } = item;
    if (
      typeof levelId !== 'string' ||
      typeof levelScore !== 'number' ||
      (stars !== null && typeof stars !== 'number')
    )
      return null;
    entries[levelId] = {
      completed: true,
      bestScore: levelScore,
      stars: stars ?? NO_STARS,
    };
  }
  return { gameId, highScore: bestScore, levels: entries };
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
