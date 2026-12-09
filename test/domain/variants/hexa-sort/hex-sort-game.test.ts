import { HexCoord } from '@domain/engine/hex/hex-coord';
import { DEFAULT_CLEAR_AT } from '@domain/variants/hexa-sort/sort-rules';
import {
  ColorStackMother,
  HexaSortTestBuilder,
} from '@test/builders/hexa-sort-test-builder';

const CENTER = new HexCoord(0, 0);
const EAST = new HexCoord(1, 0);
const FAR_EAST = new HexCoord(2, 0);
const FAR_WEST = new HexCoord(-2, 0);
const FAR_SOUTH_WEST = new HexCoord(-2, 1);
const WEST = new HexCoord(-1, 0);

/** The tray-colour chips of `givenTowerForTheTray`: one short of a goal. */
const TOWER_RUN = DEFAULT_CLEAR_AT - 1;

describe('createHexSortGame', () => {
  it('should_start_on_a_19_cell_board_with_one_stack_in_the_tray', () => {
    // Act
    const sort = new HexaSortTestBuilder().givenSeed(1).buildGame();

    // Assert
    expect(sort.boardSize).toBe(19);
    expect(sort.state.tray.height).toBeGreaterThanOrEqual(sort.minTrayHeight);
    expect(sort.state).toMatchObject({ score: 0, moveCount: 0, goals: 0 });
  });

  it('should_build_a_bigger_board_when_the_setup_sets_the_radius', () => {
    // Act
    const sort = new HexaSortTestBuilder()
      .givenSeed(1)
      .givenRadius(3)
      .buildGame();

    // Assert: radius comes from the level, not from a constant.
    expect(sort.boardSize).toBe(37);
  });

  it('should_start_with_the_level_initial_stacks', () => {
    // Act
    const sort = new HexaSortTestBuilder()
      .givenSeed(1)
      .givenStack(EAST, [0, 1, 1])
      .buildGame();

    // Assert
    expect(sort.stackOn(EAST)).toEqual([0, 1, 1]);
  });

  it('should_place_the_tray_stack_and_draw_the_next_one', () => {
    // Arrange
    const sort = new HexaSortTestBuilder().givenSeed(5).buildGame();

    // Act
    const result = sort.whenPlacing(CENTER);

    // Assert
    expect(result.kind).toBe('applied');
    expect(sort.stackOn(CENTER)).toEqual(sort.firstTray.chips);
    expect(sort.state.tray.equals(sort.nextTray)).toBe(true);
    expect(sort.state.moveCount).toBe(1);
  });

  it('should_reject_a_move_when_the_cell_is_occupied', () => {
    // Arrange
    const sort = new HexaSortTestBuilder()
      .givenSeed(5)
      .givenStack(CENTER, [3])
      .buildGame();
    const tray = sort.state.tray;

    // Act
    const result = sort.whenPlacing(CENTER);

    // Assert: nothing changes (RN-20).
    expect(result).toMatchObject({
      kind: 'rejected',
      reason: 'cell-taken',
    });
    expect(sort.stackOn(CENTER)).toEqual([3]);
    expect(sort.state.tray).toBe(tray);
    expect(sort.state.moveCount).toBe(0);
  });

  it.each([
    ['blocked', CENTER],
    ['off the board', new HexCoord(3, 0)],
  ])('should_reject_a_move_when_the_cell_is_%s', (_case, cell) => {
    // Arrange
    const sort = new HexaSortTestBuilder()
      .givenSeed(5)
      .givenBlocked(CENTER)
      .buildGame();

    // Act
    const result = sort.whenPlacing(cell);

    // Assert
    expect(result).toMatchObject({
      kind: 'rejected',
      reason: 'off-board',
    });
  });

  it('should_run_the_cascade_after_placing', () => {
    // Arrange: two stacks east of the centre, built around the tray's top
    // colour so placing on the centre starts a chain of two transfers.
    const sort = new HexaSortTestBuilder()
      .givenSeed(11)
      .givenStack(EAST, ColorStackMother.matching)
      .givenStack(FAR_EAST, ColorStackMother.twoOtherThan)
      .buildGame();
    const top = sort.firstTray.top();
    const [other] = ColorStackMother.otherThan(top, sort.colors);

    // Act
    const result = sort.whenPlacing(CENTER);

    // Assert: east's top joins the centre; the exposed colour moves on.
    expect(result.kind).toBe('applied');
    expect(sort.stackOn(CENTER)).toEqual([...sort.firstTray.chips, top]);
    expect(sort.stackOn(EAST)).toBeUndefined();
    expect(sort.stackOn(FAR_EAST)).toEqual([other, other, other]);
  });

  it('should_play_the_same_game_when_the_seed_is_the_same', () => {
    // Arrange
    const moves = [CENTER, EAST, FAR_EAST, new HexCoord(0, 1)];
    const play = () => {
      const sort = new HexaSortTestBuilder().givenSeed(21).buildGame();
      return moves.map((cell) => {
        sort.whenPlacing(cell);
        sort.whenTheCascadeWasShown();
        return [sort.state.tray.chips, moves.map((c) => sort.stackOn(c))];
      });
    };

    // Act / Assert
    expect(play()).toEqual(play());
  });

  it('should_count_the_goal_and_score_its_chips_when_a_tower_completes', () => {
    // Arrange: a tower of nine next to the centre, in the tray's top colour.
    const sort = new HexaSortTestBuilder()
      .givenSeed(11)
      .givenTowerForTheTray(EAST)
      .buildGame();

    // Act
    sort.whenPlacing(CENTER);

    // Assert: the run (the tower's nine plus the tray's run) is gone and
    // scored; the tower's chip under it stays in play, with what the tray
    // stack left on the centre (RN-23, RN-40).
    const chipsLeft =
      (sort.stackOn(CENTER)?.length ?? 0) + (sort.stackOn(EAST)?.length ?? 0);
    expect(chipsLeft).toBe(
      sort.firstTray.chips.length - sort.firstTray.topRun() + 1,
    );
    expect(sort.state.goals).toBe(1);
    expect(sort.state.score).toBe(TOWER_RUN + sort.firstTray.topRun());
  });

  it('should_add_the_goals_of_each_move_to_the_counter', () => {
    // Arrange: one tower for the first tray stack and one, far from it, for
    // the second.
    const sort = new HexaSortTestBuilder()
      .givenSeed(11)
      .givenTowerForTheTray(EAST)
      .givenTowerForTheNextTray(FAR_SOUTH_WEST)
      .buildGame();

    // Act
    sort.whenPlacing(CENTER);
    sort.whenTheCascadeWasShown();
    sort.whenPlacing(FAR_WEST);

    // Assert
    expect(sort.stackOn(FAR_SOUTH_WEST)).toBeUndefined();
    expect(sort.state.goals).toBe(2);
  });

  describe('end of the game (RN-24)', () => {
    it('should_win_when_a_cascade_reaches_the_goal_target', () => {
      // Arrange
      const sort = new HexaSortTestBuilder()
        .givenSeed(11)
        .givenGoalTarget(1)
        .givenTowerForTheTray(EAST)
        .buildGame();

      // Act
      const result = sort.whenPlacing(CENTER);
      sort.whenTheCascadeWasShown();

      // Assert
      expect(result).toMatchObject({ pendingOutcome: 'victory' });
      expect(sort.status).toBe('finished');
      expect(sort.outcome).toBe('victory');
    });

    it('should_win_when_one_cascade_passes_the_goal_target', () => {
      // Arrange: the tray's top run completes the tower on east; what is
      // left of the tray then completes the tower on west. Two goals for a
      // target of one.
      const sort = new HexaSortTestBuilder()
        .givenATwoColourTray()
        .givenGoalTarget(1)
        .givenTowerForTheTray(EAST)
        .givenTowerForTheRestOfTheTray(WEST)
        .buildGame();

      // Act
      sort.whenPlacing(CENTER);
      sort.whenTheCascadeWasShown();

      // Assert
      expect(sort.state.goals).toBe(2);
      expect(sort.outcome).toBe('victory');
    });

    it('should_keep_playing_when_goals_are_below_the_target', () => {
      // Arrange
      const sort = new HexaSortTestBuilder()
        .givenSeed(11)
        .givenGoalTarget(2)
        .givenTowerForTheTray(EAST)
        .buildGame();

      // Act
      const result = sort.whenPlacing(CENTER);
      sort.whenTheCascadeWasShown();

      // Assert
      expect(sort.state.goals).toBe(1);
      expect(result).toMatchObject({ pendingOutcome: null });
      expect(sort.status).toBe('playing');
    });

    it('should_lose_and_reject_moves_when_the_board_is_full_after_the_cascade', () => {
      // Arrange: every cell but the centre holds a stack the tray ignores.
      const sort = new HexaSortTestBuilder()
        .givenSeed(11)
        .givenEveryCellFilledBut(CENTER)
        .buildGame();

      // Act
      const result = sort.whenPlacing(CENTER);
      sort.whenTheCascadeWasShown();
      const next = sort.whenPlacing(EAST);

      // Assert
      expect(result).toMatchObject({ pendingOutcome: 'defeat' });
      expect(sort.outcome).toBe('defeat');
      expect(next).toEqual({ kind: 'rejected', reason: 'finished' });
    });

    it('should_keep_playing_when_the_cascade_frees_the_last_filled_cell', () => {
      // Arrange: the centre is the last free cell, but east is a tower the
      // tray completes, so the cascade frees east.
      const sort = new HexaSortTestBuilder()
        .givenSeed(11)
        .givenEveryCellFilledBut(CENTER, [EAST])
        .givenTowerForTheTray(EAST)
        .buildGame();

      // Act
      const result = sort.whenPlacing(CENTER);
      sort.whenTheCascadeWasShown();

      // Assert
      expect(sort.isEmpty(EAST)).toBe(true);
      expect(result).toMatchObject({ pendingOutcome: null });
      expect(sort.status).toBe('playing');
    });

    it('should_not_count_blocked_cells_as_empty_when_the_board_fills', () => {
      // Arrange: far east is blocked and left without a stack.
      const sort = new HexaSortTestBuilder()
        .givenSeed(11)
        .givenBlocked(FAR_EAST)
        .givenEveryCellFilledBut(CENTER, [FAR_EAST])
        .buildGame();

      // Act
      sort.whenPlacing(CENTER);
      sort.whenTheCascadeWasShown();

      // Assert
      expect(sort.outcome).toBe('defeat');
    });

    it.each([0, -1, 1.5])(
      'should_throw_when_goal_target_is_not_a_positive_integer (%p)',
      (goalTarget) => {
        // Arrange
        const builder = new HexaSortTestBuilder()
          .givenSeed(1)
          .givenGoalTarget(goalTarget);

        // Act
        const act = () => builder.buildGame();

        // Assert
        expect(act).toThrow(
          `The goal target must be an integer >= 1: ${goalTarget}`,
        );
      },
    );
  });
});

describe('summarizeSortGame', () => {
  it('should_summarize_score_moves_and_seed_when_the_game_is_won', () => {
    // Arrange
    const sort = new HexaSortTestBuilder()
      .givenSeed(11)
      .givenGoalTarget(1)
      .givenTowerForTheTray(EAST)
      .buildGame();
    sort.whenPlacing(CENTER);
    sort.whenTheCascadeWasShown();

    // Act
    const summary = sort.whenSummarizing('sort-01', 42_000);

    // Assert: the seed is shown at the end (RF-16).
    expect(summary).toEqual({
      gameId: 'hexa-sort',
      levelId: 'sort-01',
      reason: 'victory',
      score: TOWER_RUN + sort.firstTray.topRun(),
      moveCount: 1,
      durationMs: 42_000,
      seed: 11,
    });
  });

  it('should_summarize_the_score_when_the_game_is_lost', () => {
    // Arrange
    const sort = new HexaSortTestBuilder()
      .givenSeed(11)
      .givenEveryCellFilledBut(CENTER)
      .buildGame();
    sort.whenPlacing(CENTER);
    sort.whenTheCascadeWasShown();

    // Act
    const summary = sort.whenSummarizing('sort-01', 5_000);

    // Assert
    expect(summary).toMatchObject({ reason: 'defeat', score: 0, seed: 11 });
  });

  it('should_return_no_summary_when_the_game_is_still_playing', () => {
    // Arrange
    const sort = new HexaSortTestBuilder().givenSeed(11).buildGame();

    // Act
    const summary = sort.whenSummarizing('sort-01', 1_000);

    // Assert
    expect(summary).toBeNull();
  });
});
