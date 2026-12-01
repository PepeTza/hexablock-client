import type { GameId } from '@domain/progress/player-progress';

import type { SeedSettingsEntry } from './admin-seed-config-repository';

/**
 * What the server answered for a variant's seed configuration: one entry
 * with `levelId: null` for Hexa Lines and Hexa Merge, one per level for
 * Hexa Sort (`api-contracts.md` §7).
 */
export type SeedConfigDownload =
  | { readonly status: 'ok'; readonly entries: readonly SeedSettingsEntry[] }
  | { readonly status: 'unavailable' };

/**
 * Port (DIP): the API's public `GET /seed-config/{gameId}` (CU-15 step 5).
 * Split from `ISeedConfigRepository` (ISP): starting a game reads the copy
 * on the phone, only the content refresh talks to the server.
 */
export interface ISeedConfigApi {
  fetch(gameId: GameId): Promise<SeedConfigDownload>;
}
