import type { GameId } from '@domain/progress/player-progress';

import type { SeedSettingsEntry } from './admin-seed-config-repository';

/**
 * Port (DIP): writes the last downloaded seed configuration on the phone
 * (CU-15 step 5, RN-05), so a game started offline uses it. Reading it is
 * `ISeedConfigRepository`; the local store implements both.
 */
export interface ISeedConfigStore {
  /**
   * Replaces everything stored for `gameId` with `entries`; `true` when that
   * changed what was stored.
   */
  replace(
    gameId: GameId,
    entries: readonly SeedSettingsEntry[],
  ): Promise<boolean>;
}
