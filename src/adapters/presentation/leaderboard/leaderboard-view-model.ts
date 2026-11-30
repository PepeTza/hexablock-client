import type { GameId } from '@domain/progress/player-progress';

/** One table the player can open for a variant: global or one level (RN-34). */
export interface LeaderboardTableOption {
  readonly levelId: string | null;
  readonly label: string;
}

/** A variant listed in the leaderboard screen. */
export interface LeaderboardVariantOption {
  readonly gameId: GameId;
  readonly name: string;
}

/** One ready-to-show row; `isMe` marks the player's own row. */
export interface LeaderboardRow {
  readonly key: string;
  readonly rankLabel: string;
  readonly username: string;
  readonly scoreLabel: string;
  readonly isMe: boolean;
}

/**
 * What the passive leaderboard view shows (CU-14):
 * - `table`: the top rows, the player's own position line and, when nobody
 *   has a score yet, an empty-table text.
 * - `account-required`: guest (A1) or expired session (CU-11 A5), with a
 *   button to the account screen.
 * - `notice`: offline, a level without a table or an unexpected failure.
 */
export type LeaderboardViewModel =
  | {
      readonly kind: 'table';
      readonly rows: readonly LeaderboardRow[];
      readonly meLabel: string;
      readonly emptyLabel: string | null;
    }
  | {
      readonly kind: 'account-required';
      readonly message: string;
      readonly actionLabel: string;
    }
  | { readonly kind: 'notice'; readonly message: string };
