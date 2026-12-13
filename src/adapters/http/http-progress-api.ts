import type {
  IProgressApi,
  ProgressPullResult,
  ProgressPushResult,
} from '@application/ports/progress-api';
import { isRecord } from '@domain/engine/guards/type-guards';
import {
  NO_STARS,
  type LevelProgressEntry,
  type PlayerProgress,
} from '@domain/progress/player-progress';

import type { HttpClient } from './http-client';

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
  constructor(private readonly client: HttpClient) {}

  async push(
    progress: PlayerProgress,
    accessToken: string,
  ): Promise<ProgressPushResult> {
    const answer = await this.client.send({
      method: 'PUT',
      path: `/progress/${encodeURIComponent(progress.gameId)}`,
      accessToken,
      body: toContract(progress),
    });
    if (answer.kind === 'unreachable') return { status: 'retry-later' };
    if (answer.status === 400) return { status: 'invalid' };
    if (answer.status === 401) return { status: 'unauthorized' };
    if (!answer.ok) return { status: 'retry-later' };
    const merged = fromContract(answer.body);
    return merged === null || merged.gameId !== progress.gameId
      ? { status: 'retry-later' }
      : { status: 'merged', progress: merged };
  }

  async pull(accessToken: string): Promise<ProgressPullResult> {
    const answer = await this.client.send({
      method: 'GET',
      path: '/progress',
      accessToken,
    });
    if (answer.kind === 'unreachable') return { status: 'retry-later' };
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
}

function isInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value);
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
    !isInteger(bestScore) ||
    !Array.isArray(levels)
  )
    return null;
  const entries: Record<string, LevelProgressEntry> = {};
  for (const item of levels) {
    if (!isRecord(item)) return null;
    const { levelId, bestScore: levelScore, stars } = item;
    if (
      typeof levelId !== 'string' ||
      !isInteger(levelScore) ||
      (stars !== null && !isInteger(stars))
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
