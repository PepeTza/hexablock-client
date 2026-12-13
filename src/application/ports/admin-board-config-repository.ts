import type { GameId } from '@domain/progress/player-progress';

import type { Either } from '../common/either';

/** A game's board config as the server keeps it (api-contracts §8). */
export interface BoardSettings {
  readonly radius: number;
  /** When an admin last changed it (ISO 8601 UTC); `null` for the default. */
  readonly updatedAt: string | null;
}

export class BoardSettingsError extends Error {
  constructor(
    readonly code: 'invalid-input' | 'forbidden' | 'unavailable',
    message: string,
  ) {
    super(message);
  }
}

/** Port for reading and administering a game's board config (#348). */
export interface IAdminBoardConfigRepository {
  read(gameId: GameId): Promise<Either<BoardSettingsError, BoardSettings>>;
  save(
    gameId: GameId,
    radius: number,
  ): Promise<Either<BoardSettingsError, BoardSettings>>;
}
