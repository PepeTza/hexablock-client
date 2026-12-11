import {
  MAX_STARS,
  type GameId,
  type LevelProgressEntry,
  type PlayerProgress,
} from '@domain/progress/player-progress';

export interface PlayerProgressOverrides {
  readonly gameId?: GameId;
  readonly highScore?: number;
}

export interface CompletedLevelOverrides {
  readonly gameId?: GameId;
  readonly levelId?: string;
  readonly bestScore?: number;
  readonly stars?: number;
}

/** A level's saved progress, with the id of its level. */
export interface SavedLevel extends LevelProgressEntry {
  readonly id: string;
}

interface BuildData {
  readonly gameId: GameId;
  readonly highScore: number;
  readonly levels: Readonly<Record<string, LevelProgressEntry>>;
}

/**
 * Object Mother (test data): a player's saved progress for one variant. Every
 * actor is static and goes through `build`, the only place that assembles
 * the progress and the one that refuses an invalid one.
 */
export class PlayerProgressMother {
  /** Progress of an endless variant: only a high score. */
  static aPlayerProgress(
    overrides: PlayerProgressOverrides = {},
  ): PlayerProgress {
    return PlayerProgressMother.build({
      gameId: overrides.gameId ?? 'hexa-lines',
      highScore: overrides.highScore ?? 320,
      levels: {},
    });
  }

  /** Progress of a level-based variant with one level completed. */
  static withACompletedLevel(
    overrides: CompletedLevelOverrides = {},
  ): PlayerProgress {
    return PlayerProgressMother.build({
      gameId: overrides.gameId ?? 'hexa-fit',
      highScore: 0,
      levels: {
        [overrides.levelId ?? 'fit-01']: {
          completed: true,
          bestScore: overrides.bestScore ?? 250,
          stars: overrides.stars ?? MAX_STARS,
        },
      },
    });
  }

  /** Progress of a level-based variant with the given levels saved. */
  static withTheLevels(
    levels: readonly SavedLevel[],
    overrides: PlayerProgressOverrides = {},
  ): PlayerProgress {
    if (new Set(levels.map(({ id }) => id)).size !== levels.length) {
      throw new Error('PlayerProgressMother: refused one level twice');
    }
    return PlayerProgressMother.build({
      gameId: overrides.gameId ?? 'hexa-fit',
      highScore: overrides.highScore ?? 0,
      levels: Object.fromEntries(
        levels.map(({ id, completed, bestScore, stars }) => [
          id,
          { completed, bestScore, stars },
        ]),
      ),
    });
  }

  private static build(data: BuildData): PlayerProgress {
    const levelsValid = Object.values(data.levels).every(
      (level) =>
        level.bestScore >= 0 && level.stars >= 0 && level.stars <= MAX_STARS,
    );
    if (data.gameId.trim() === '' || data.highScore < 0 || !levelsValid) {
      throw new Error('PlayerProgressMother: refused an invalid progress');
    }
    return {
      gameId: data.gameId,
      highScore: data.highScore,
      levels: data.levels,
    };
  }
}
