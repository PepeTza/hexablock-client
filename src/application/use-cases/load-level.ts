import type { LevelDefinition } from '@domain/content/level-definition';
import type { GameId } from '@domain/progress/player-progress';

import { Either } from '../common/either';
import type { ILevelRepository } from '../ports/level-repository';
import type { AsyncCommandService } from './use-case';

export interface LoadLevelInput {
  readonly gameId: GameId;
  readonly levelId: string;
}

/**
 * Query (CU-01 step 3): the whole level about to start, its spec included,
 * whether it was bundled with the app or downloaded later (RN-38), or
 * `undefined` when the variant has no level with that id.
 */
export class LoadLevelUseCase implements AsyncCommandService<
  LoadLevelInput,
  LevelDefinition | undefined
> {
  constructor(private readonly levels: ILevelRepository<LevelDefinition>) {}

  async execute({
    gameId,
    levelId,
  }: LoadLevelInput): Promise<Either<Error, LevelDefinition | undefined>> {
    const level = await this.levels.findById(gameId, levelId);
    return Either.right(level ?? undefined);
  }
}
