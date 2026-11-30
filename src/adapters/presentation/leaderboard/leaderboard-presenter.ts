import type { Either } from '@application/common/either';
import type { LeaderboardQuery } from '@application/ports/leaderboard-api';
import type { LeaderboardResult } from '@application/use-cases/get-leaderboard';
import type {
  LevelSelection,
  LoadLevelsInput,
} from '@application/use-cases/load-levels';
import type { AsyncCommandService } from '@application/use-cases/use-case';
import type { GameId } from '@domain/progress/player-progress';

import type { MenuVariantEntry } from '../main-menu/main-menu-view-model';
import type {
  LeaderboardTableOption,
  LeaderboardVariantOption,
  LeaderboardViewModel,
} from './leaderboard-view-model';

/** Dependencies of `LeaderboardPresenter`, wired in the composition root. */
export interface LeaderboardPresenterDependencies {
  /** `GetLeaderboardUseCase` already wrapped in its aspects. */
  readonly getLeaderboard: AsyncCommandService<
    LeaderboardQuery,
    LeaderboardResult
  >;
  readonly loadLevels?: AsyncCommandService<LoadLevelsInput, LevelSelection>;
  /** The same list as the main menu, so a new variant appears here too (OCP). */
  readonly variants: readonly MenuVariantEntry[];
}

const GLOBAL_TABLE: LeaderboardTableOption = { levelId: null, label: 'Global' };

/** Fixed texts; the server's text is never shown (decision 22). */
const TEXT = {
  guest: 'Create an account to see the leaderboard and appear in it.',
  expired: 'Your session expired. Log in again to see the leaderboard.',
  accountAction: 'Go to account',
  offline: 'Could not reach the server. Check your connection and try again.',
  notFound: 'This table has no leaderboard yet.',
  unexpected: 'Something went wrong. Try again.',
  noOwnScore: 'You have no score in this table yet.',
  empty: 'No scores yet. Be the first!',
} as const;

/**
 * Presenter for the leaderboard screen (CU-14): lists the variants and their
 * tables (global, plus one per level where the variant has levels, RN-34)
 * and turns each `LeaderboardResult` into ready-to-show text, so the screen
 * holds no rules. The player's row is found by username, because the
 * contract's `me` carries only the rank and score.
 */
export class LeaderboardPresenter {
  constructor(private readonly deps: LeaderboardPresenterDependencies) {}

  variants(): readonly LeaderboardVariantOption[] {
    return this.deps.variants.map(({ gameId, name }) => ({ gameId, name }));
  }

  async tableOptions(
    gameId: GameId,
  ): Promise<readonly LeaderboardTableOption[]> {
    const entry = this.deps.variants.find(
      (variant) => variant.gameId === gameId,
    );
    const loadLevels = this.deps.loadLevels;
    if (entry?.progressKind !== 'levels' || loadLevels === undefined)
      return [GLOBAL_TABLE];
    const loaded = await loadLevels.execute({ gameId }).catch((): null => null);
    const levels = loaded?.isRight() === true ? loaded.value.levels : [];
    return [
      GLOBAL_TABLE,
      ...levels.map((level, index) => ({
        levelId: level.id,
        label: `Level ${index + 1}`,
      })),
    ];
  }

  async load(query: LeaderboardQuery): Promise<LeaderboardViewModel> {
    let outcome: Either<Error, LeaderboardResult>;
    try {
      outcome = await this.deps.getLeaderboard.execute(query);
    } catch {
      return { kind: 'notice', message: TEXT.unexpected };
    }
    return outcome.fold<LeaderboardViewModel>(
      () => ({ kind: 'notice', message: TEXT.unexpected }),
      (result) => present(result),
    );
  }
}

function present(result: LeaderboardResult): LeaderboardViewModel {
  switch (result.status) {
    case 'guest':
      return {
        kind: 'account-required',
        message: TEXT.guest,
        actionLabel: TEXT.accountAction,
      };
    case 'session-expired':
      return {
        kind: 'account-required',
        message: TEXT.expired,
        actionLabel: TEXT.accountAction,
      };
    case 'offline':
      return { kind: 'notice', message: TEXT.offline };
    case 'not-found':
      return { kind: 'notice', message: TEXT.notFound };
    case 'ok': {
      const { entries, me } = result.table;
      return {
        kind: 'table',
        rows: entries.map((entry) => ({
          key: `${entry.rank}-${entry.username}`,
          rankLabel: `#${entry.rank}`,
          username: entry.username,
          scoreLabel: String(entry.score),
          isMe: entry.username === result.username,
        })),
        meLabel:
          me === null
            ? TEXT.noOwnScore
            : `Your position: #${me.rank} · ${me.score}`,
        emptyLabel: entries.length === 0 ? TEXT.empty : null,
      };
    }
  }
}
