import { Either } from '@application/common/either';
import {
  LevelPublishError,
  type ILevelPublisher,
  type LevelDraft,
} from '@application/ports/level-publisher';
import type { LevelDefinition } from '@domain/content/level-definition';

/**
 * Fake of the publisher port: keeps every draft the server received, and
 * answers with the level it creates or with the message it rejects it with.
 */
export class RecordingLevelPublisher implements ILevelPublisher {
  private readonly drafts: LevelDraft[] = [];

  constructor(
    private readonly created: LevelDefinition,
    private readonly rejection: string | null,
  ) {}

  publish(
    draft: LevelDraft,
  ): Promise<Either<LevelPublishError, LevelDefinition>> {
    this.drafts.push(draft);
    return Promise.resolve(
      this.rejection === null
        ? Either.right(this.created)
        : Either.left(new LevelPublishError('invalid-level', this.rejection)),
    );
  }

  received(): readonly LevelDraft[] {
    return [...this.drafts];
  }
}
