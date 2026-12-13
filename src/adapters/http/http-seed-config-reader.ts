import type { SeedSettingsEntry } from '@application/ports/admin-seed-config-repository';
import type {
  ISeedConfigApi,
  SeedConfigDownload,
} from '@application/ports/seed-config-api';
import { isSeedValue, type SeedConfig } from '@domain/content/seed-config';
import { isRecord } from '@domain/engine/guards/type-guards';
import type { GameId } from '@domain/progress/player-progress';

import type { HttpClient } from './http-client';

function readConfig(value: unknown): SeedConfig | null {
  if (!isRecord(value)) return null;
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
  if (!isRecord(data) || data.gameId !== gameId) return null;
  if (!Object.hasOwn(data, 'levels')) {
    const config = readConfig(data.config);
    return config === null ? null : [{ levelId: null, config }];
  }
  if (!Array.isArray(data.levels)) return null;
  const levels: readonly unknown[] = data.levels;
  const entries: SeedSettingsEntry[] = [];
  for (const entry of levels) {
    if (!isRecord(entry) || typeof entry.levelId !== 'string') return null;
    const config = readConfig(entry.config);
    if (config === null) return null;
    entries.push({ levelId: entry.levelId, config });
  }
  return entries;
}

/**
 * Adapter for the public `GET /seed-config/{gameId}` (`api-contracts.md` §7,
 * CU-15 step 5). The content refresh downloads a variant's whole
 * configuration and stores it on the phone; a game without a seed is answered
 * `400` by the server, and unavailable data is never an error so the caller
 * keeps what it has.
 */
export class HttpSeedConfigReader implements ISeedConfigApi {
  constructor(private readonly client: HttpClient) {}

  async fetch(gameId: GameId): Promise<SeedConfigDownload> {
    const answer = await this.client.send({
      method: 'GET',
      path: '/seed-config/' + encodeURIComponent(gameId),
    });
    if (answer.kind === 'unreachable' || !answer.ok)
      return { status: 'unavailable' };
    const entries = readEntries(gameId, answer.body);
    return entries === null
      ? { status: 'unavailable' }
      : { status: 'ok', entries };
  }
}
