import {
  BOARD_CONFIG_GAMES,
  isBoardRadius,
  MERGE_BOARD_RADIUS_RANGE,
} from '@domain/content/board-config';
import type { GameId } from '@domain/progress/player-progress';

import { Either } from '../common/either';
import {
  type BoardSettings,
  BoardSettingsError,
  type IAdminBoardConfigRepository,
} from '../ports/admin-board-config-repository';
import type { AsyncCommandService } from './use-case';

export interface LoadBoardConfigInput {
  readonly gameId: GameId;
}

export interface SaveBoardConfigInput {
  readonly gameId: GameId;
  readonly radius: number;
}

function invalid(message: string): Promise<Either<BoardSettingsError, never>> {
  return Promise.resolve(
    Either.left(new BoardSettingsError('invalid-input', message)),
  );
}

const NO_BOARD_CONFIG = 'This game has no board settings.';

/**
 * Read a game's board config before editing it (#348). Only a game in
 * `BOARD_CONFIG_GAMES` has one. Like the seed settings, `execute` declares
 * `BoardSettingsError`, so callers keep its `code` (D-23).
 */
export class LoadBoardConfigUseCase implements AsyncCommandService<
  LoadBoardConfigInput,
  BoardSettings
> {
  constructor(
    private readonly repository: Pick<IAdminBoardConfigRepository, 'read'>,
  ) {}

  execute({
    gameId,
  }: LoadBoardConfigInput): Promise<Either<BoardSettingsError, BoardSettings>> {
    if (!BOARD_CONFIG_GAMES.includes(gameId)) return invalid(NO_BOARD_CONFIG);
    return this.repository.read(gameId);
  }
}

/**
 * Validate the radius before passing it to the admin port (#348): the game
 * has a board config and the radius is within `MERGE_BOARD_RADIUS_RANGE`, so
 * an invalid one never reaches the server.
 */
export class SaveBoardConfigUseCase implements AsyncCommandService<
  SaveBoardConfigInput,
  BoardSettings
> {
  constructor(
    private readonly repository: Pick<IAdminBoardConfigRepository, 'save'>,
  ) {}

  execute({
    gameId,
    radius,
  }: SaveBoardConfigInput): Promise<Either<BoardSettingsError, BoardSettings>> {
    if (!BOARD_CONFIG_GAMES.includes(gameId)) return invalid(NO_BOARD_CONFIG);
    if (!isBoardRadius(radius)) {
      const { min, max } = MERGE_BOARD_RADIUS_RANGE;
      return invalid(`Use an integer radius from ${min} to ${max}.`);
    }
    return this.repository.save(gameId, radius);
  }
}
