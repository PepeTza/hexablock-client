import { HexCoord } from '@domain/engine/hex/hex-coord';
import {
  ColorStackMother,
  HexaSortTestBuilder,
} from '@test/builders/hexa-sort-test-builder';
import { SquareCoord } from '@test/builders/square-geometry';

const CENTER = new HexCoord(0, 0);
const EAST = new HexCoord(1, 0);
const FAR_WEST = new HexCoord(-2, 0);

describe('SortGamePresenter', () => {
  it('should_lock_input_when_a_placement_is_resolving', () => {
    // Arrange: a stack of the tray's colour next to the centre.
    const sort = new HexaSortTestBuilder()
      .givenStack(EAST, ColorStackMother.matching)
      .build();

    // Act
    const frames = sort.whenPlacing(CENTER);
    const second = sort.whenPlacing(FAR_WEST);

    // Assert: the cascade is being shown, so the next placement is ignored
    // (RN-06).
    expect(frames).not.toBeNull();
    expect(sort.view.isResolving).toBe(true);
    expect(second).toBeNull();
    expect(sort.view.moveCount).toBe(1);
  });

  it('should_unlock_input_when_the_resolution_is_done', () => {
    // Arrange
    const sort = new HexaSortTestBuilder()
      .givenStack(EAST, ColorStackMother.matching)
      .build();
    sort.whenPlacing(CENTER);

    // Act
    sort.whenTheCascadeWasShown();
    const next = sort.whenPlacing(FAR_WEST);

    // Assert
    expect(next).not.toBeNull();
    expect(sort.view.moveCount).toBe(2);
  });

  it('should_return_one_frame_per_cascade_step_when_a_placement_merges', () => {
    // Arrange
    const builder = new HexaSortTestBuilder();
    const tray = builder.trayTop();
    const sort = builder.givenStack(EAST, ColorStackMother.matching).build();
    const trayChips = sort.view.tray;

    // Act
    const frames = sort.whenPlacing(CENTER) ?? [];

    // Assert: first the placed stack, at least one merge, and the last
    // frame is the board the session kept.
    expect(frames.length).toBeGreaterThanOrEqual(2);
    const first = frames[0]?.board.find(
      (cell) => cell.coord.key() === CENTER.key(),
    );
    expect(first?.chips).toEqual(trayChips);
    expect(frames.at(-1)?.board).toEqual(sort.view.board);
    expect(trayChips.at(-1)).toBe(tray);
  });

  it('should_say_which_chips_move_where_when_a_placement_merges', () => {
    // Arrange: east shows one chip of the tray's colour; the placed stack
    // wins the tie as the resolving cell (RN-22), so east's chip moves to it.
    const builder = new HexaSortTestBuilder();
    const tray = builder.trayTop();
    const sort = builder.givenStack(EAST, ColorStackMother.matching).build();

    // Act
    const frames = sort.whenPlacing(CENTER) ?? [];

    // Assert: the placement itself moves nothing; the merge says where its
    // chips come from and go to, so the screen can animate them.
    expect(frames[0]?.transfer).toBeNull();
    const transfer = frames[1]?.transfer;
    expect(transfer?.from.key()).toBe(EAST.key());
    expect(transfer?.to.key()).toBe(CENTER.key());
    expect(transfer?.chips).toEqual([tray]);
  });

  it('should_reject_a_placement_on_an_occupied_cell', () => {
    // Arrange
    const sort = new HexaSortTestBuilder()
      .givenStack(EAST, ColorStackMother.otherThan)
      .build();

    // Act
    const frames = sort.whenPlacing(EAST);

    // Assert: nothing changed and input is still accepted (RN-20).
    expect(frames).toBeNull();
    expect(sort.view.isResolving).toBe(false);
    expect(sort.view.moveCount).toBe(0);
  });

  it('should_finish_once_with_the_level_id_when_the_game_is_over', async () => {
    // Arrange: one goal wins, and the tray's run completes the tower.
    const sort = new HexaSortTestBuilder()
      .givenGoalTarget(1)
      .givenStack(EAST, ColorStackMother.towerOf)
      .build();
    sort.whenPlacing(CENTER);
    const whileShowing = sort.whenFinishing();

    // Act
    sort.whenTheCascadeWasShown();
    const first = sort.whenFinishing();
    const second = sort.whenFinishing();
    await first;

    // Assert: the game ends only once the cascade was shown, and is
    // finished exactly once, for its level.
    expect(whileShowing).toBeNull();
    expect(second).toBe(first);
    expect(sort.view.isOver).toBe(true);
    expect(sort.finishedGames()).toEqual([
      expect.objectContaining({
        gameId: 'hexa-sort',
        levelId: sort.levelId,
        reason: 'victory',
        moveCount: 1,
      }),
    ]);
  });

  it('should_place_on_a_square_board', () => {
    // Arrange
    const sort = new HexaSortTestBuilder().buildOnASquareRow(3);

    // Act
    const frames = sort.whenPlacing(new SquareCoord(1, 0));

    // Assert: the presenter never assumes hexagons; with no neighbour of
    // its colour the placed stack stays where it was placed.
    expect(frames).toHaveLength(1);
    expect(sort.view.board.map((cell) => cell.chips !== null)).toEqual([
      false,
      true,
      false,
    ]);
    expect(frames?.[0]?.board).toEqual(sort.view.board);
  });
});
