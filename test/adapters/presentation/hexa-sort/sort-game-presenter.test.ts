import {
  SortGamePresenter,
  type SortMoveRejectionReason,
} from '@adapters/presentation/hexa-sort/sort-game-presenter';
import { ENGLISH } from '@adapters/presentation/i18n/messages-en';
import { SPANISH } from '@adapters/presentation/i18n/messages-es';
import { LanguageTexts } from '@adapters/presentation/i18n/text-source';
import { createHexSortGame } from '@domain/variants/hexa-sort/hex-sort-game';
import {
  FakeClock,
  RecordingFinishGame,
} from '@test/builders/game-session-test-builder';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import {
  ColorStackMother,
  HexaSortTestBuilder,
  stepsOf,
} from '@test/builders/hexa-sort-test-builder';
import { SquareCoord } from '@test/builders/square-geometry';

const CENTER = new HexCoord(0, 0);
const EAST = new HexCoord(1, 0);
const FAR_WEST = new HexCoord(-2, 0);

describe('SortGamePresenter', () => {
  it.each([
    {
      paused: false,
      target: EAST,
      reason: 'cell-taken',
      en: ENGLISH.sort.moveRejected['cell-taken'],
      es: SPANISH.sort.moveRejected['cell-taken'],
    },
    {
      paused: false,
      target: new HexCoord(9, 9),
      reason: 'off-board',
      en: ENGLISH.sort.moveRejected['off-board'],
      es: SPANISH.sort.moveRejected['off-board'],
    },
    {
      paused: true,
      target: EAST,
      reason: 'paused',
      en: ENGLISH.common.moveRejected.paused,
      es: SPANISH.common.moveRejected.paused,
    },
  ])(
    'should_translate_the_rejection_when_the_reason_is_$reason',
    ({ paused, target, reason, en, es }) => {
      // Arrange
      const texts = new LanguageTexts('en');
      const game = createHexSortGame(11, {
        goalTarget: 2,
        tray: { colors: 4, minHeight: 1, maxHeight: 1, maxColorsPerStack: 1 },
        initialStacks: [{ cell: EAST, chips: [3] }],
      });
      const presenter = new SortGamePresenter(
        game,
        'sort-demo',
        2,
        new RecordingFinishGame(),
        new FakeClock(),
        texts,
      );
      if (paused) presenter.controls.pause();

      // Act
      const placement = presenter.place(target);
      texts.use('es');
      const spanish =
        placement.kind === 'rejected'
          ? presenter.rejectionMessage(placement.reason)
          : null;

      // Assert
      expect(placement).toEqual({ kind: 'rejected', reason, message: en });
      expect(spanish).toBe(es);
    },
  );

  it.each<readonly [SortMoveRejectionReason, string, string]>([
    [
      'resolving',
      ENGLISH.common.moveRejected.resolving,
      SPANISH.common.moveRejected.resolving,
    ],
    [
      'paused',
      ENGLISH.common.moveRejected.paused,
      SPANISH.common.moveRejected.paused,
    ],
    [
      'finished',
      ENGLISH.common.moveRejected.finished,
      SPANISH.common.moveRejected.finished,
    ],
    [
      'off-board',
      ENGLISH.sort.moveRejected['off-board'],
      SPANISH.sort.moveRejected['off-board'],
    ],
    [
      'cell-taken',
      ENGLISH.sort.moveRejected['cell-taken'],
      SPANISH.sort.moveRejected['cell-taken'],
    ],
  ])(
    'should_resolve_english_and_spanish_text_for_every_sort_code_%s',
    (reason, expectedEn, expectedEs) => {
      // Arrange
      const texts = new LanguageTexts('en');
      const game = createHexSortGame(11, {
        goalTarget: 2,
        tray: { colors: 4, minHeight: 1, maxHeight: 1, maxColorsPerStack: 1 },
        initialStacks: [],
      });
      const presenter = new SortGamePresenter(
        game,
        'sort-demo',
        2,
        new RecordingFinishGame(),
        new FakeClock(),
        texts,
      );

      // Act
      const english = presenter.rejectionMessage(reason);
      texts.use('es');
      const spanish = presenter.rejectionMessage(reason);

      // Assert
      expect(english).toBe(expectedEn);
      expect(spanish).toBe(expectedEs);
      expect(spanish).not.toBe(english);
    },
  );

  it('should_lock_input_when_a_placement_is_resolving', () => {
    // Arrange: a stack of the tray's colour next to the centre.
    const sort = new HexaSortTestBuilder()
      .givenStack(EAST, ColorStackMother.matching)
      .build();

    // Act
    const first = sort.whenPlacing(CENTER);
    const second = sort.whenPlacing(FAR_WEST);

    // Assert: the cascade is being shown, so the next placement is ignored
    // (RN-06).
    expect(first.kind).toBe('placed');
    expect(sort.view.isResolving).toBe(true);
    expect(second.kind).toBe('rejected');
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
    expect(next.kind).toBe('placed');
    expect(sort.view.moveCount).toBe(2);
  });

  it('should_show_the_top_run_when_a_stack_has_two_colours', () => {
    // Arrange: two blues under seven reds, far from the placement.
    const sort = new HexaSortTestBuilder()
      .givenStack(FAR_WEST, [1, 1, 0, 0, 0, 0, 0, 0, 0])
      .build();

    // Act
    const cell = sort.view.board.find(
      ({ coord }) => coord.key() === FAR_WEST.key(),
    );

    // Assert: the seven reds the goal counts (RN-23), not all nine chips.
    expect(cell?.topRun).toBe(7);
  });

  it('should_start_with_the_placed_stack_and_end_on_the_kept_board_when_a_placement_merges', () => {
    // Arrange
    const sort = new HexaSortTestBuilder()
      .givenStack(EAST, ColorStackMother.matching)
      .build();
    const trayChips = sort.view.tray;

    // Act
    const frames = stepsOf(sort.whenPlacing(CENTER));

    // Assert: first the placed stack, at least one merge, and the last
    // frame is the board the session kept.
    expect(frames.length).toBeGreaterThanOrEqual(2);
    const first = frames[0]?.board.find(
      (cell) => cell.coord.key() === CENTER.key(),
    );
    expect(first?.chips).toEqual(trayChips);
    expect(frames.at(-1)?.board).toEqual(sort.view.board);
  });

  it('should_say_which_chips_move_where_when_a_placement_merges', () => {
    // Arrange: east shows one chip of the tray's colour; the placed stack
    // wins the tie as the resolving cell (RN-22), so east's chip moves to it.
    const builder = new HexaSortTestBuilder();
    const tray = builder.trayTop();
    const sort = builder.givenStack(EAST, ColorStackMother.matching).build();

    // Act
    const frames = stepsOf(sort.whenPlacing(CENTER));

    // Assert: the placement itself moves nothing; the merge says where its
    // chips come from and go to, so the screen can animate them.
    expect(frames[0]?.transfer).toBeNull();
    const transfer = frames[1]?.transfer;
    expect(transfer?.from.key()).toBe(EAST.key());
    expect(transfer?.to.key()).toBe(CENTER.key());
    expect(transfer?.chips).toEqual([tray]);
  });

  it('should_reject_the_placement_with_its_reason_when_the_cell_is_occupied', () => {
    // Arrange
    const sort = new HexaSortTestBuilder()
      .givenStack(EAST, ColorStackMother.otherThan)
      .build();

    // Act
    const placement = sort.whenPlacing(EAST);

    // Assert: the screen gets the session's reason, nothing changed and
    // input is still accepted (RN-20).
    expect(placement).toEqual({
      kind: 'rejected',
      reason: 'cell-taken',
      message: 'That cell already holds a stack.',
    });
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

  it('should_place_the_stack_when_the_board_is_square', () => {
    // Arrange
    const sort = new HexaSortTestBuilder().buildOnASquareRow(3);

    // Act
    const frames = stepsOf(sort.whenPlacing(new SquareCoord(1, 0)));

    // Assert: the presenter never assumes hexagons; with no neighbour of
    // its colour the placed stack stays where it was placed.
    expect(frames).toHaveLength(1);
    expect(sort.view.board.map((cell) => cell.chips !== null)).toEqual([
      false,
      true,
      false,
    ]);
    expect(frames[0]?.board).toEqual(sort.view.board);
  });
});
