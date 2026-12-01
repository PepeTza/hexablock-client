import { LeaderboardPresenter } from '@adapters/presentation/leaderboard/leaderboard-presenter';
import { MENU_VARIANTS } from '@adapters/presentation/main-menu/menu-variants';
import { Either } from '@application/common/either';
import type { LeaderboardQuery } from '@application/ports/leaderboard-api';
import type { LeaderboardResult } from '@application/use-cases/get-leaderboard';
import type {
  LevelSelection,
  LoadLevelsInput,
} from '@application/use-cases/load-levels';
import type { AsyncCommandService } from '@application/use-cases/use-case';
import { aLeaderboardTable } from '@test/builders/leaderboard-test-builder';
import { englishTexts } from '@test/builders/language-test-builder';

function stubGetLeaderboard(
  result: LeaderboardResult,
): AsyncCommandService<LeaderboardQuery, LeaderboardResult> {
  return { execute: () => Promise.resolve(Either.right(result)) };
}

function stubLoadLevels(
  ids: readonly string[],
): AsyncCommandService<LoadLevelsInput, LevelSelection> {
  return {
    execute: () =>
      Promise.resolve(
        Either.right({
          levels: ids.map((id, index) => ({
            id,
            order: index + 1,
            locked: false,
            completed: false,
            stars: 0,
            bestScore: 0,
          })),
          completedLevels: 0,
          totalStars: 0,
        }),
      ),
  };
}

describe('LeaderboardPresenter', () => {
  it('should_highlight_the_player_row_when_they_are_in_the_top', async () => {
    // Arrange
    const presenter = new LeaderboardPresenter({
      texts: englishTexts(),
      getLeaderboard: stubGetLeaderboard({
        status: 'ok',
        table: aLeaderboardTable(),
        username: 'test_player',
      }),
      variants: MENU_VARIANTS,
    });

    // Act
    const viewModel = await presenter.load({
      gameId: 'hexa-lines',
      levelId: null,
    });

    // Assert
    expect(viewModel).toEqual({
      kind: 'table',
      rows: [
        {
          key: '1-ana',
          rankLabel: '#1',
          username: 'ana',
          scoreLabel: '15230',
          isMe: false,
        },
        {
          key: '2-test_player',
          rankLabel: '#2',
          username: 'test_player',
          scoreLabel: '8120',
          isMe: true,
        },
      ],
      meLabel: 'Your position: #2 · 8120',
      emptyLabel: null,
    });
  });

  it('should_show_the_player_position_when_they_are_outside_the_top', async () => {
    // Arrange
    const presenter = new LeaderboardPresenter({
      texts: englishTexts(),
      getLeaderboard: stubGetLeaderboard({
        status: 'ok',
        table: aLeaderboardTable({ me: { rank: 74, score: 1200 } }),
        username: 'outside_player',
      }),
      variants: MENU_VARIANTS,
    });

    // Act
    const viewModel = await presenter.load({
      gameId: 'hexa-lines',
      levelId: null,
    });

    // Assert
    expect(viewModel.kind === 'table' && viewModel.meLabel).toBe(
      'Your position: #74 · 1200',
    );
    expect(
      viewModel.kind === 'table' && viewModel.rows.every((row) => !row.isMe),
    ).toBe(true);
  });

  it('should_say_the_player_has_no_score_when_me_is_null', async () => {
    // Arrange
    const presenter = new LeaderboardPresenter({
      texts: englishTexts(),
      getLeaderboard: stubGetLeaderboard({
        status: 'ok',
        table: aLeaderboardTable({ me: null }),
        username: 'new_player',
      }),
      variants: MENU_VARIANTS,
    });

    // Act
    const viewModel = await presenter.load({
      gameId: 'hexa-lines',
      levelId: null,
    });

    // Assert
    expect(viewModel.kind === 'table' && viewModel.meLabel).toBe(
      'You have no score in this table yet.',
    );
  });

  it('should_invite_to_register_when_the_player_is_a_guest', async () => {
    // Arrange
    const presenter = new LeaderboardPresenter({
      texts: englishTexts(),
      getLeaderboard: stubGetLeaderboard({ status: 'guest' }),
      variants: MENU_VARIANTS,
    });

    // Act
    const viewModel = await presenter.load({
      gameId: 'hexa-lines',
      levelId: null,
    });

    // Assert
    expect(viewModel.kind).toBe('account-required');
    expect(viewModel.kind === 'account-required' && viewModel.actionLabel).toBe(
      'Go to account',
    );
  });

  it('should_show_an_offline_notice_when_the_server_cannot_be_reached', async () => {
    // Arrange
    const presenter = new LeaderboardPresenter({
      texts: englishTexts(),
      getLeaderboard: stubGetLeaderboard({ status: 'offline' }),
      variants: MENU_VARIANTS,
    });

    // Act
    const viewModel = await presenter.load({
      gameId: 'hexa-lines',
      levelId: null,
    });

    // Assert
    expect(viewModel).toEqual({
      kind: 'notice',
      message:
        'Could not reach the server. Check your connection and try again.',
    });
  });

  it('should_list_global_and_each_level_when_the_variant_has_levels', async () => {
    // Arrange
    const presenter = new LeaderboardPresenter({
      texts: englishTexts(),
      getLeaderboard: stubGetLeaderboard({ status: 'guest' }),
      loadLevels: stubLoadLevels(['fit-1', 'fit-2']),
      variants: MENU_VARIANTS,
    });

    // Act
    const options = await presenter.tableOptions('hexa-fit');

    // Assert
    expect(options).toEqual([
      { levelId: null, label: 'Global' },
      { levelId: 'fit-1', label: 'Level 1' },
      { levelId: 'fit-2', label: 'Level 2' },
    ]);
  });

  it('should_list_only_global_when_the_variant_is_endless', async () => {
    // Arrange
    const presenter = new LeaderboardPresenter({
      texts: englishTexts(),
      getLeaderboard: stubGetLeaderboard({ status: 'guest' }),
      loadLevels: stubLoadLevels(['should-not-appear']),
      variants: MENU_VARIANTS,
    });

    // Act
    const options = await presenter.tableOptions('hexa-merge');

    // Assert
    expect(options).toEqual([{ levelId: null, label: 'Global' }]);
  });

  it('should_ask_to_log_in_again_when_the_session_has_expired', async () => {
    // Arrange
    const presenter = new LeaderboardPresenter({
      texts: englishTexts(),
      getLeaderboard: stubGetLeaderboard({ status: 'session-expired' }),
      variants: MENU_VARIANTS,
    });

    // Act
    const viewModel = await presenter.load({
      gameId: 'hexa-lines',
      levelId: null,
    });

    // Assert
    expect(viewModel).toEqual({
      kind: 'account-required',
      message: 'Your session expired. Log in again to see the leaderboard.',
      actionLabel: 'Go to account',
    });
  });

  it('should_show_a_not_found_notice_when_the_table_does_not_exist', async () => {
    // Arrange
    const presenter = new LeaderboardPresenter({
      texts: englishTexts(),
      getLeaderboard: stubGetLeaderboard({ status: 'not-found' }),
      variants: MENU_VARIANTS,
    });

    // Act
    const viewModel = await presenter.load({
      gameId: 'hexa-sort',
      levelId: 'missing',
    });

    // Assert
    expect(viewModel).toEqual({
      kind: 'notice',
      message: 'This table has no leaderboard yet.',
    });
  });

  it('should_show_an_empty_table_label_when_nobody_has_scored_yet', async () => {
    // Arrange
    const presenter = new LeaderboardPresenter({
      texts: englishTexts(),
      getLeaderboard: stubGetLeaderboard({
        status: 'ok',
        table: aLeaderboardTable({ entries: [], me: null }),
        username: 'new_player',
      }),
      variants: MENU_VARIANTS,
    });

    // Act
    const viewModel = await presenter.load({
      gameId: 'hexa-lines',
      levelId: null,
    });

    // Assert
    expect(viewModel.kind === 'table' && viewModel.emptyLabel).toBe(
      'No scores yet. Be the first!',
    );
  });

  it('should_show_an_unexpected_notice_when_the_use_case_returns_left', async () => {
    // Arrange
    const presenter = new LeaderboardPresenter({
      texts: englishTexts(),
      getLeaderboard: {
        execute: () => Promise.resolve(Either.left(new Error('boom'))),
      },
      variants: MENU_VARIANTS,
    });

    // Act
    const viewModel = await presenter.load({
      gameId: 'hexa-lines',
      levelId: null,
    });

    // Assert
    expect(viewModel).toEqual({
      kind: 'notice',
      message: 'Something went wrong. Try again.',
    });
  });
});
