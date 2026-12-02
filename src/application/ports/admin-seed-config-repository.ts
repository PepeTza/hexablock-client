import type { SeedConfig } from '@domain/content/seed-config';
import type { GameId } from '@domain/progress/player-progress';
import type { Either } from '../common/either';

/**
 * What a seed configuration applies to: a whole variant, or one of its levels
 * when the variant's seeds are per level (`SeedScope`, D-15).
 */
export interface SeedTarget {
  readonly gameId: GameId;
  /** Only for a variant whose seeds are per level. */
  readonly levelId?: string;
}

export interface SeedSettingsEntry {
  readonly levelId: string | null;
  readonly config: SeedConfig;
}

export class SeedSettingsError extends Error {
  constructor(
    readonly code: 'invalid-input' | 'forbidden' | 'not-found' | 'unavailable',
    message: string,
  ) {
    super(message);
  }
}

/** Port for reading and administering the published seed configuration (CU-18). */
export interface IAdminSeedConfigRepository {
  read(
    gameId: GameId,
  ): Promise<Either<SeedSettingsError, readonly SeedSettingsEntry[]>>;
  save(
    target: SeedTarget,
    config: SeedConfig,
  ): Promise<Either<SeedSettingsError, void>>;
}
