import type { LevelDefinition } from '@domain/content/level-definition';
import type { ILevelValidator } from '@domain/content/level-validator';
import type { GameId } from '@domain/progress/player-progress';

import { Either } from '../common/either';
import {
  LevelPublishError,
  type ILevelPublisher,
  type LevelDraft,
} from '../ports/level-publisher';
import type { AsyncCommandService } from './use-case';

/**
 * CU-17: the admin publishes a level. It is checked first with the game's own
 * validator and sent to the server only when it passes, because a published
 * level can never be changed or removed (RN-37, D-16). `execute` declares
 * `LevelPublishError`, narrower than `Error`, so callers keep its `code`
 * (D-23). The validators come by game, so Fit and Sort share this use case.
 */
export class CreateLevelUseCase implements AsyncCommandService<
  LevelDraft,
  LevelDefinition
> {
  constructor(
    private readonly validators: ReadonlyMap<GameId, ILevelValidator>,
    private readonly publisher: ILevelPublisher,
  ) {}

  execute(
    draft: LevelDraft,
  ): Promise<Either<LevelPublishError, LevelDefinition>> {
    const validator = this.validators.get(draft.gameId);
    if (validator === undefined) {
      return rejected(`${draft.gameId} levels cannot be validated yet`);
    }
    // The validators read a whole level; the server assigns these fields,
    // and no validator checks them.
    const result = validator.validate({
      id: 'draft',
      order: 1,
      publishedAt: new Date(0).toISOString(),
      gameId: draft.gameId,
      schemaVersion: draft.schemaVersion,
      spec: draft.spec,
    });
    if (!result.valid) {
      const [first] = result.errors;
      return rejected(
        first === undefined
          ? 'Invalid level'
          : `${first.field}: ${first.message}`,
      );
    }
    return this.publisher.publish(draft);
  }
}

function rejected(
  message: string,
): Promise<Either<LevelPublishError, LevelDefinition>> {
  return Promise.resolve(
    Either.left(new LevelPublishError('invalid-level', message)),
  );
}
