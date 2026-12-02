import type {
  LevelDefinition,
  LevelSpec,
} from '@domain/content/level-definition';
import type { SeedConfig } from '@domain/content/seed-config';
import type { GameId } from '@domain/progress/player-progress';

import type { Either } from '../common/either';

/** A level the admin wants to publish: the body of `POST /levels/{gameId}`. */
export interface LevelDraft {
  readonly gameId: GameId;
  readonly schemaVersion: number;
  readonly spec: LevelSpec;
  /** Required by the server for level-based seeded games (Hexa Sort). */
  readonly seedConfig?: SeedConfig;
}

export class LevelPublishError extends Error {
  constructor(
    /**
     * `unreadable-answer`: the server accepted the level but its answer could
     * not be read, so the level IS published and must not be sent again.
     */
    readonly code:
      'invalid-level' | 'forbidden' | 'unavailable' | 'unreadable-answer',
    message: string,
  ) {
    super(message);
  }
}

/**
 * Port for publishing a level on the server (CU-17). The server assigns the
 * level's `id`, `order` and `publishedAt` and answers with the new level.
 */
export interface ILevelPublisher {
  publish(
    draft: LevelDraft,
  ): Promise<Either<LevelPublishError, LevelDefinition>>;
}
