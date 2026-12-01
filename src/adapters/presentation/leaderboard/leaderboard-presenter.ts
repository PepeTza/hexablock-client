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
import type { Messages } from '../i18n/messages';
import type { ITextSource } from '../i18n/text-source';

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
  readonly texts: ITextSource;
}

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
    const text = this.deps.texts.messages().leaderboard;
    const global: LeaderboardTableOption = {
      levelId: null,
      label: text.global,
    };
    const entry = this.deps.variants.find(
      (variant) => variant.gameId === gameId,
    );
    const loadLevels = this.deps.loadLevels;
    if (entry?.progressKind !== 'levels' || loadLevels === undefined)
      return [global];
    const loaded = await loadLevels.execute({ gameId }).catch((): null => null);
    const levels = loaded?.isRight() === true ? loaded.value.levels : [];
    return [
      global,
      ...levels.map((level, index) => ({
        levelId: level.id,
        label: text.level(index + 1),
      })),
    ];
  }

  async load(query: LeaderboardQuery): Promise<LeaderboardViewModel> {
    const messages = this.deps.texts.messages();
    const unexpected = messages.common.unexpected;
    let outcome: Either<Error, LeaderboardResult>;
    try {
      outcome = await this.deps.getLeaderboard.execute(query);
    } catch {
      return { kind: 'notice', message: unexpected };
    }
    return outcome.fold<LeaderboardViewModel>(
      () => ({ kind: 'notice', message: unexpected }),
      (result) => present(result, messages.leaderboard),
    );
  }
}

/** Fixed texts; the server's text is never shown (decision 22). */
function present(
  result: LeaderboardResult,
  text: Messages['leaderboard'],
): LeaderboardViewModel {
  switch (result.status) {
    case 'guest':
      return {
        kind: 'account-required',
        message: text.guest,
        actionLabel: text.goToAccount,
      };
    case 'session-expired':
      return {
        kind: 'account-required',
        message: text.expired,
        actionLabel: text.goToAccount,
      };
    case 'offline':
      return { kind: 'notice', message: text.offline };
    case 'not-found':
      return { kind: 'notice', message: text.notFound };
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
          me === null ? text.noOwnScore : text.yourPosition(me.rank, me.score),
        emptyLabel: entries.length === 0 ? text.empty : null,
      };
    }
  }
}
