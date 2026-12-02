import type { SeedSettingsEntry } from '@application/ports/admin-seed-config-repository';
import type {
  ISeedConfigApi,
  SeedConfigDownload,
} from '@application/ports/seed-config-api';
import type { ISeedConfigRepository } from '@application/ports/seed-config-repository';
import { isSeedValue, type SeedConfig } from '@domain/content/seed-config';
import type { GameId } from '@domain/progress/player-progress';

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readConfig(value: unknown): SeedConfig | null {
  if (!record(value)) return null;
  if (value.mode === 'random' && !Object.hasOwn(value, 'value'))
    return { mode: 'random' };
  return value.mode === 'fixed' && isSeedValue(value.value)
    ? { mode: 'fixed', value: value.value }
    : null;
}

/**
 * Translates the body of `GET /seed-config/{gameId}` (`api-contracts.md` §7)
 * into entries; `null` when any part cannot be read, so a half-read answer
 * never replaces a good stored one. The shape of the answer says where the
 * seed is set, whatever the variant (#242): a `levels` list for a variant
 * with a seed per level, one `config` for a variant with one seed.
 */
function readEntries(
  gameId: GameId,
  data: unknown,
): readonly SeedSettingsEntry[] | null {
  if (!record(data) || data.gameId !== gameId) return null;
  if (!Object.hasOwn(data, 'levels')) {
    const config = readConfig(data.config);
    return config === null ? null : [{ levelId: null, config }];
  }
  if (!Array.isArray(data.levels)) return null;
  const levels: readonly unknown[] = data.levels;
  const entries: SeedSettingsEntry[] = [];
  for (const entry of levels) {
    if (!record(entry) || typeof entry.levelId !== 'string') return null;
    const config = readConfig(entry.config);
    if (config === null) return null;
    entries.push({ levelId: entry.levelId, config });
  }
  return entries;
}

/**
 * Adapter for the public `GET /seed-config/{gameId}` (CU-15 step 5). The
 * content refresh downloads a variant's whole configuration with `fetch`
 * (`ISeedConfigApi`) and stores it on the phone. `findSeedConfig` reads one
 * entry straight from the server with a short deadline; the app now starts
 * games from the stored copy, so it is kept for callers that need the live
 * value; a game without a seed is answered `400` by the server, so it gets
 * `null` too. Unavailable data is never an error: the caller keeps what it
 * has.
 */
export class HttpSeedConfigReader
  implements ISeedConfigRepository, ISeedConfigApi
{
  constructor(
    private readonly baseUrl: string,
    private readonly request: (
      url: string,
      init?: RequestInit,
    ) => Promise<Response> = (url, init) => fetch(url, init),
    private readonly timeoutMs = 2000,
  ) {}

  async fetch(gameId: GameId): Promise<SeedConfigDownload> {
    const entries = await this.withDeadline((signal) =>
      this.read(gameId, signal),
    );
    return entries === null
      ? { status: 'unavailable' }
      : { status: 'ok', entries };
  }

  async findSeedConfig(
    gameId: GameId,
    levelId?: string,
  ): Promise<SeedConfig | null> {
    const entries = await this.withDeadline((signal) =>
      this.read(gameId, signal),
    );
    const matches = (entries ?? []).filter(
      (entry) => entry.levelId === (levelId ?? null),
    );
    return matches.length === 1 ? (matches[0]?.config ?? null) : null;
  }

  private async withDeadline<T>(
    work: (signal: AbortSignal) => Promise<T | null>,
  ): Promise<T | null> {
    const controller = new AbortController();
    let deadline: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeout = new Promise<null>((resolve) => {
        deadline = setTimeout(() => {
          resolve(null);
          controller.abort();
        }, this.timeoutMs);
      });
      return await Promise.race([work(controller.signal), timeout]);
    } catch {
      return null;
    } finally {
      clearTimeout(deadline);
    }
  }

  private async read(
    gameId: GameId,
    signal: AbortSignal,
  ): Promise<readonly SeedSettingsEntry[] | null> {
    const response = await this.request(
      this.baseUrl.replace(/\/$/, '') + '/seed-config/' + gameId,
      { signal },
    );
    if (!response.ok) return null;
    const data: unknown = await response.json();
    return readEntries(gameId, data);
  }
}
