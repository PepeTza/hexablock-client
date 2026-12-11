import type { GameId } from '@domain/progress/player-progress';
import type {
  FinishedGameSummary,
  FinishReason,
} from '@domain/progress/progress-model';

export interface FinishedGameOverrides {
  readonly gameId?: GameId;
  readonly score?: number;
  readonly seed?: number | null;
  /** The level played, for the level-based actors. */
  readonly levelId?: string;
}

interface BuildData extends Omit<FinishedGameOverrides, 'levelId'> {
  readonly gameId: GameId;
  readonly levelId: string | null;
  readonly reason: FinishReason;
}

/**
 * Object Mother (test data): the finished games handed to `FinishGameUseCase`
 * (CU-07). `aFinishedGame` is the neutral actor; the others exist only for
 * tests where the reason or the variant is the condition.
 */
export class FinishedGameMother {
  static aFinishedGame(
    overrides: FinishedGameOverrides = {},
  ): FinishedGameSummary {
    return FinishedGameMother.build({
      gameId: 'hexa-lines',
      levelId: null,
      reason: 'defeat',
      ...overrides,
    });
  }

  static aQuit(overrides: FinishedGameOverrides = {}): FinishedGameSummary {
    return FinishedGameMother.build({
      gameId: 'hexa-fit',
      levelId: 'fit-01',
      reason: 'quit',
      score: 0,
      seed: null,
      ...overrides,
    });
  }

  static aLevelVictory(
    overrides: FinishedGameOverrides = {},
  ): FinishedGameSummary {
    return FinishedGameMother.build({
      gameId: 'hexa-fit',
      levelId: 'fit-01',
      reason: 'victory',
      seed: null,
      ...overrides,
    });
  }

  static aSortVictory(
    overrides: FinishedGameOverrides = {},
  ): FinishedGameSummary {
    return FinishedGameMother.build({
      gameId: 'hexa-sort',
      levelId: 'sort-01',
      reason: 'victory',
      ...overrides,
    });
  }

  static aSortDefeat(
    overrides: FinishedGameOverrides = {},
  ): FinishedGameSummary {
    return FinishedGameMother.build({
      gameId: 'hexa-sort',
      levelId: 'sort-01',
      reason: 'defeat',
      ...overrides,
    });
  }

  private static build(data: BuildData): FinishedGameSummary {
    const game: FinishedGameSummary = {
      gameId: data.gameId,
      levelId: data.levelId,
      reason: data.reason,
      score: data.score ?? 120,
      moveCount: 14,
      durationMs: 90_000,
      seed: data.seed === undefined ? 7 : data.seed,
    };
    if (
      game.gameId.trim() === '' ||
      game.levelId?.trim() === '' ||
      game.score < 0
    ) {
      throw new Error('FinishedGameMother: refused an invalid finished game');
    }
    return game;
  }
}
