import { Either } from '@application/common/either';
import type { FinishGameOutput } from '@application/use-cases/finish-game';
import { BoardShape } from '@domain/engine/board/board-shape';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import { loadHexPieceCatalog } from '@domain/engine/hex/hex-piece-catalog';
import { Piece } from '@domain/engine/pieces/piece';
import { startFitGame } from '@domain/variants/hexa-fit/fit-game';

import { LanguageTexts } from '@adapters/presentation/i18n/text-source';
import {
  FitGamePresenter,
  type FitMoveRejectionReason,
} from '@adapters/presentation/hexa-fit/fit-game-presenter';
import { ENGLISH } from '@adapters/presentation/i18n/messages-en';
import { SPANISH } from '@adapters/presentation/i18n/messages-es';
import {
  FakeClock,
  RecordingFinishGame,
} from '@test/builders/game-session-test-builder';

describe('FitGamePresenter', () => {
  it.each([
    {
      paused: false,
      reason: 'outside-figure',
      en: ENGLISH.fit.moveRejected['outside-figure'],
      es: SPANISH.fit.moveRejected['outside-figure'],
    },
    {
      paused: true,
      reason: 'paused',
      en: ENGLISH.common.moveRejected.paused,
      es: SPANISH.common.moveRejected.paused,
    },
  ])(
    'should_translate_the_rejection_when_the_reason_is_$reason',
    ({ paused, reason, en, es }) => {
      // Arrange
      const single = Piece.of(loadHexPieceCatalog().get('p1-01'));
      const session = startFitGame(BoardShape.of([HexCoord.ORIGIN]), [single]);
      const texts = new LanguageTexts('en');
      const presenter = new FitGamePresenter(
        session,
        'fit-demo',
        new RecordingFinishGame(),
        new FakeClock(),
        texts,
      );
      if (paused) presenter.controls.pause();

      // Act
      const rejection = presenter.place(0, new HexCoord(1, 0));
      const english =
        rejection === null ? null : presenter.rejectionMessage(rejection);
      texts.use('es');
      const spanish =
        rejection === null ? null : presenter.rejectionMessage(rejection);

      // Assert
      expect(rejection).toBe(reason);
      expect(english).toBe(en);
      expect(spanish).toBe(es);
    },
  );

  it.each<readonly [FitMoveRejectionReason, string, string]>([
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
      'piece-not-pending',
      ENGLISH.fit.moveRejected['piece-not-pending'],
      SPANISH.fit.moveRejected['piece-not-pending'],
    ],
    [
      'piece-unavailable',
      ENGLISH.fit.moveRejected['piece-unavailable'],
      SPANISH.fit.moveRejected['piece-unavailable'],
    ],
    [
      'invalid-rotation',
      ENGLISH.fit.moveRejected['invalid-rotation'],
      SPANISH.fit.moveRejected['invalid-rotation'],
    ],
    [
      'same-position',
      ENGLISH.fit.moveRejected['same-position'],
      SPANISH.fit.moveRejected['same-position'],
    ],
    [
      'outside-figure',
      ENGLISH.fit.moveRejected['outside-figure'],
      SPANISH.fit.moveRejected['outside-figure'],
    ],
    [
      'overlaps-piece',
      ENGLISH.fit.moveRejected['overlaps-piece'],
      SPANISH.fit.moveRejected['overlaps-piece'],
    ],
  ])(
    'should_resolve_english_and_spanish_text_for_every_fit_code_%s',
    (reason, expectedEn, expectedEs) => {
      // Arrange
      const single = Piece.of(loadHexPieceCatalog().get('p1-01'));
      const session = startFitGame(BoardShape.of([HexCoord.ORIGIN]), [single]);
      const texts = new LanguageTexts('en');
      const presenter = new FitGamePresenter(
        session,
        'fit-demo',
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

  it('should_keep_elapsed_time_when_undoing_and_freeze_it_at_victory', async () => {
    // Arrange
    const origin = HexCoord.ORIGIN;
    const east = new HexCoord(1, 0);
    const single = Piece.of(loadHexPieceCatalog().get('p1-01'));
    const session = startFitGame(BoardShape.of([origin, east]), [
      single,
      single,
    ]);
    let now = 1000;
    const execute = jest.fn(() =>
      Promise.resolve(
        Either.right<FinishGameOutput>({
          score: 994,
          reason: 'victory',
          seed: null,
          isNewRecord: true,
          stars: 3,
          unlockedLevelId: null,
          saveFailed: false,
        }),
      ),
    );
    const presenter = new FitGamePresenter(
      session,
      'fit-demo',
      { execute },
      { now: () => now },
    );

    // Act
    presenter.place(0, origin);
    now += 2000;
    presenter.undo();
    const durationAfterUndo = presenter.durationMs;
    const unfinished = presenter.finishIfOver();
    presenter.redo();
    now += 1000;
    presenter.place(1, east);
    now += 5000;
    const finish = presenter.finishIfOver();
    await finish;

    // Assert
    expect(durationAfterUndo).toBe(2000);
    expect(unfinished).toBeNull();
    expect(presenter.durationMs).toBe(3000);
    expect(presenter.finishIfOver()).toBe(finish);
    expect(execute).toHaveBeenCalledTimes(1);
    expect(execute).toHaveBeenCalledWith({
      gameId: 'hexa-fit',
      levelId: 'fit-demo',
      reason: 'victory',
      score: 994,
      moveCount: 2,
      durationMs: 3000,
      seed: null,
    });
  });

  it('should_leave_the_paused_time_out_of_the_score_when_a_fit_level_is_paused', async () => {
    // Arrange
    const origin = HexCoord.ORIGIN;
    const single = Piece.of(loadHexPieceCatalog().get('p1-01'));
    const session = startFitGame(BoardShape.of([origin]), [single]);
    const clock = new FakeClock();
    const finishGame = new RecordingFinishGame();
    const presenter = new FitGamePresenter(
      session,
      'fit-demo',
      finishGame,
      clock,
    );

    // Act
    clock.advance(3_000);
    presenter.controls.pause();
    clock.advance(120_000);
    presenter.controls.resume();
    clock.advance(2_000);
    presenter.place(0, origin);
    await presenter.finishIfOver();

    // Assert (RN-07: the clock stops while paused)
    expect(finishGame.finished).toEqual([
      expect.objectContaining({ reason: 'victory', durationMs: 5_000 }),
    ]);
  });
});
