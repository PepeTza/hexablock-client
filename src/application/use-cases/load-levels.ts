import type { GameId } from '@domain/progress/player-progress';

import { Either } from '../common/either';
import {
  completedCount,
  orderedLevels,
  unlockedAt,
} from '../common/level-sequence';
import type { ILevelRepository } from '../ports/level-repository';
import type { IProgressRepository } from '../ports/progress-repository';
import type { AsyncCommandService } from './use-case';

export interface LoadLevelsInput {
  readonly gameId: GameId;
}

export interface LevelSelectionEntry {
  readonly id: string;
  readonly order: number;
  readonly locked: boolean;
  readonly completed: boolean;
  readonly stars: number;
  readonly bestScore: number;
}

export interface LevelSelection {
  readonly levels: readonly LevelSelectionEntry[];
  readonly completedLevels: number;
  readonly totalStars: number;
}

interface LoadLevelsDeps {
  readonly levels: Pick<ILevelRepository, 'findByGame'>;
  readonly progress: Pick<IProgressRepository, 'findByGame'>;
}

/** CU-08: list available levels and saved progress without changing either. */
export class LoadLevelsUseCase implements AsyncCommandService<
  LoadLevelsInput,
  LevelSelection
> {
  constructor(private readonly deps: LoadLevelsDeps) {}

  async execute({
    gameId,
  }: LoadLevelsInput): Promise<Either<Error, LevelSelection>> {
    const [storedLevels, progress] = await Promise.all([
      this.deps.levels.findByGame(gameId),
      this.deps.progress.findByGame(gameId),
    ]);
    const ordered = orderedLevels(storedLevels);
    const saved = progress?.levels ?? {};
    const levels: LevelSelectionEntry[] = [];
    const completedLevels = completedCount(ordered, saved);
    let totalStars = 0;

    for (const [index, { id, order }] of ordered.entries()) {
      const record = Object.hasOwn(saved, id) ? saved[id] : undefined;
      const completed = record?.completed === true;
      const stars = record?.stars ?? 0;
      levels.push({
        id,
        order,
        locked: !unlockedAt(ordered, index, saved),
        completed,
        stars,
        bestScore: record?.bestScore ?? 0,
      });

      totalStars += stars;
    }

    return Either.right({ levels, completedLevels, totalStars });
  }
}
