import type { GameId } from '@domain/progress/player-progress';

import { Either } from '../common/either';
import type { IBoardConfigStore } from '../ports/board-config-store';
import type { AsyncCommandService } from './use-case';

/**
 * Query (#348): the board radius the content refresh cached for a game, or
 * `undefined` when none was downloaded, so the game starts on its default
 * board. A failing store is the caller's aspects to handle: the composition
 * root wraps this query so a game never fails to start because of it.
 */
export class LoadBoardRadiusUseCase implements AsyncCommandService<
  GameId,
  number | undefined
> {
  constructor(private readonly boardConfigs: IBoardConfigStore) {}

  async execute(gameId: GameId): Promise<Either<Error, number | undefined>> {
    return Either.right((await this.boardConfigs.read(gameId)) ?? undefined);
  }
}
