import { MAX_STARS } from '@domain/progress/player-progress';
import type { FinishReason } from '@domain/progress/progress-model';

import type { GameResultInput } from '@adapters/presentation/game-result/game-result-view-model';

export interface GameResultOverrides {
  readonly gameId?: GameResultInput['gameId'];
  readonly variantName?: string;
  readonly levelId?: string | null;
  readonly score?: number;
  readonly seed?: number | null;
  readonly isNewRecord?: boolean;
  readonly stars?: number | null;
  readonly unlockedLevelId?: string | null;
  readonly nextLevelId?: string | null;
  readonly saveFailed?: boolean;
}

interface BuildData extends GameResultOverrides {
  readonly reason: FinishReason;
}

/**
 * Object Mother (test data): what the result screen receives when a game
 * finishes (CU-07). `aVictory` is the neutral actor: no seed, no stars, no
 * record, nothing unlocked and saved, so each test names only its condition.
 * The presenter never reads the game id, so the context is fixed here.
 */
export class GameResultMother {
  static aVictory(overrides: GameResultOverrides = {}): GameResultInput {
    return GameResultMother.build({ reason: 'victory', ...overrides });
  }

  static aDefeat(overrides: GameResultOverrides = {}): GameResultInput {
    return GameResultMother.build({ reason: 'defeat', ...overrides });
  }

  private static build(data: BuildData): GameResultInput {
    const score = data.score ?? 320;
    const stars = data.stars ?? null;
    if (score < 0) {
      throw new RangeError(`A score cannot be negative: ${score}`);
    }
    if (stars !== null && (stars < 0 || stars > MAX_STARS)) {
      throw new RangeError(`Stars must be 0..${MAX_STARS}: ${stars}`);
    }
    return {
      gameId: data.gameId ?? 'hexa-lines',
      variantName: data.variantName ?? 'Hexa Lines',
      levelId: data.levelId ?? null,
      result: {
        score,
        seed: data.seed ?? null,
        reason: data.reason,
        isNewRecord: data.isNewRecord ?? false,
        stars,
        unlockedLevelId: data.unlockedLevelId ?? null,
        nextLevelId: data.nextLevelId ?? null,
        saveFailed: data.saveFailed ?? false,
      },
    };
  }
}
