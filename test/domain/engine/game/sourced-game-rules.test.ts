import { GameRulesTestAPI } from '@test/builders/game-session/game-rules-test-api';
import { DealingGameTestAPI } from '@test/builders/game-session/dealing-game-test-api';

describe('SourcedGameRules', () => {
  it('should_leave_the_given_state_untouched_when_playing', () => {
    // Given
    const api = new GameRulesTestAPI().givenThePieces(['a', 'b', 'c']);

    // When
    api.whenPlayingInARow([0, 0]);

    // Then
    api.thenTheStartingStateIsUntouched();
  });

  it('should_save_the_advanced_snapshot_when_resolve_with_spreads_the_old_one', () => {
    // Given
    const api = new GameRulesTestAPI().givenThePieces(['a', 'b', 'c']);

    // When
    api.whenPlayingInARow([0, 0], [1, 0]);

    // Then
    api.thenTheTrayIs(['a', 'b']);
  });

  it.each([
    [
      'a_fixed_source',
      (api: GameRulesTestAPI) => api.givenThePieces(['a', 'b', 'c']),
    ],
    [
      'a_seeded_random_source',
      (api: GameRulesTestAPI) =>
        api.givenARandomPool(['a', 'b', 'c', 'd', 'e'], 7),
    ],
  ])(
    'should_deal_the_same_pieces_when_replaying_from_a_saved_state_with_%s',
    (_source, given) => {
      // Given
      const api = given(new GameRulesTestAPI()).givenAGameSavedAfterPlaying(
        [0, 0],
        [1, 0],
      );

      // When
      api.whenReplayingFromTheSavedState([0, 1], [-1, 0]);

      // Then
      api.thenBothReplaysDealtTheSamePieces().thenTheReplaysKeepTheSavedTray();
    },
  );

  it('should_deal_from_the_start_when_the_original_source_advances_after_the_game_starts', () => {
    // Given
    const api = new GameRulesTestAPI()
      .givenThePieces(['a', 'b', 'c'])
      .givenTheOriginalSourceDealsAfterTheStart(2);

    // When
    api.whenPlayingInARow([0, 0]);

    // Then
    api.thenTheTrayIs(['a']);
  });

  it('should_keep_the_state_unchanged_when_resolve_with_throws', () => {
    // Given
    const api = new GameRulesTestAPI()
      .givenThePieces(['a', 'b', 'c'])
      .givenTheRulesFailAfterDrawing();

    // When
    api.whenPlayingInARow([0, 0]);

    // Then
    api
      .thenThePlayFailsWith('resolution failed')
      .thenTheStartingSourceStillDeals(['a']);
  });

  it('should_not_fork_the_source_when_the_move_is_rejected', () => {
    // Given
    const api = new GameRulesTestAPI()
      .givenTheCopiesOfTheSourceAreCounted()
      .givenTheCellIsTaken(0, 0);

    // When
    api.whenPlayingInARow([0, 0]);

    // Then
    api
      .thenTheMoveIsRejectedFor('cell-taken')
      .thenTheRulesNeverResolved()
      .thenTheSourceIsNotCopied();
  });

  it('should_not_compile_when_drawing_from_a_snapshot', () => {
    // Given
    const api = new GameRulesTestAPI();

    // When
    api.whenReadingTheStartingSnapshot();

    // Then: a snapshot only forks copies; checked by `npm run typecheck`.
    api.thenTheSnapshotCannotDeal();
  });

  it('should_keep_the_source_of_the_game_when_previewing_an_accepted_move', () => {
    // Given
    const api = new DealingGameTestAPI().givenThePieces(['a', 'b', 'c']);

    // When
    api.whenPreviewingThenPlayingAnother([0, 0], [1, 0]);

    // Then
    api.thenThePreviewIsApplied().thenTheTrayIs(['a']);
  });

  it('should_deal_the_same_pieces_when_two_games_share_a_seed_with_and_without_previews', () => {
    // Given
    const api = new DealingGameTestAPI().givenARandomPool(
      ['p1', 'p2', 'p3', 'p4', 'p5'],
      42,
    );

    // When
    api.whenTwoGamesWithTheSameSeedPlayAndOnePreviewsEveryMove();

    // Then
    api.thenTheTrayHas(4).thenBothGamesDealtTheSamePieces();
  });
});
