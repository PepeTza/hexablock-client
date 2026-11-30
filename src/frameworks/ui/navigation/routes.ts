import type { GameResultInput } from '@adapters/presentation/game-result/game-result-view-model';
import type { GameId } from '@domain/progress/player-progress';

/** Route parameter map for the main React Navigation native stack (D-20). */
export type RootStackParamList = {
  Home: undefined;
  LevelSelection: { gameId: GameId; name: string; showStars: boolean };
  Variant: { gameId: GameId; name: string; levelId?: string | null };
  Settings: undefined;
  Account: undefined;
  GameResult: GameResultInput;
  /** Opens on a variant and table; empty opens the first variant's global table. */
  Leaderboard: { gameId?: GameId; levelId?: string | null } | undefined;
};
