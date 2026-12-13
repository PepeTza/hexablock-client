import {
  FitGamePresenter,
  type FitMoveOutcome,
} from '@adapters/presentation/hexa-fit/fit-game-presenter';
import type { AudioEffectCue } from '@application/ports/audio-player';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import type { FitRejectionReason } from '@domain/variants/hexa-fit/fit-rules';
import type { PieceId } from '@domain/variants/hexa-fit/fit-state';

import { TranslatingPresenterTestAPI } from './game-presenter-test-api';
import {
  type FitCell,
  type FitFigure,
  type FitPieceShape,
  FitGameMother,
} from '../fit-game/fit-game-mother';

/** The level every game plays. */
export const LEVEL_ID = 'fit-01';

/** A cell of the figure by name, or one outside every figure. */
export type FitTarget = FitCell | 'outside the figure';

/** Far from every figure the Mother draws. */
const OUTSIDE = new HexCoord(5, 0);

/** What a preview showed: whether it fits, and the cells by key. */
interface Preview {
  readonly valid: boolean;
  readonly cells: readonly string[];
}

/**
 * Testing API: the Hexa Fit screen's presenter (RN-26 to RN-31, RN-07,
 * CU-07). `given` records the figure and the tray's pieces;
 * `when` starts the hexagonal game from `FitGameMother` behind its presenter
 * and places, drags, rotates, removes, undoes and redoes pieces, recording
 * each rejection and sound; `then` checks the view, the previews, the
 * sounds and the time played.
 */
export class FitPresenterTestAPI extends TranslatingPresenterTestAPI<
  FitRejectionReason,
  FitGamePresenter
> {
  private figure: FitFigure = 'a row of three';
  private pieces: readonly FitPieceShape[] = ['single', 'single', 'single'];
  private cells: ReadonlyMap<FitCell, HexCoord> = new Map();
  private readonly previews: Preview[] = [];
  private readonly sounds: (AudioEffectCue | null)[] = [];

  // GIVEN
  /** A figure the Mother draws and the tray's pieces, in order. */
  givenTheFigure(figure: FitFigure, ...pieces: FitPieceShape[]): this {
    this.figure = figure;
    this.pieces = pieces;
    return this;
  }

  // WHEN
  /** Places the piece and the screen finishes showing the move (RN-06). */
  whenPlacing(piece: PieceId, target: FitTarget): this {
    return this.played((presenter) => {
      this.recorded(presenter.place(piece, this.coordOf(target)));
      presenter.resolutionDone();
    });
  }

  /** Places the piece while the screen is still showing the last move. */
  whenPlacingBeforeTheResolutionIsShown(
    piece: PieceId,
    target: FitTarget,
  ): this {
    return this.played((presenter) =>
      this.recorded(presenter.place(piece, this.coordOf(target))),
    );
  }

  /** The player drags a piece over a cell without dropping it. */
  whenDragging(piece: PieceId, target: FitTarget): this {
    return this.played((presenter) => {
      const { valid, cells } = presenter.preview(piece, this.coordOf(target));
      this.previews.push({ valid, cells: cells.map((cell) => cell.key()) });
    });
  }

  whenRotating(piece: PieceId): this {
    return this.played((presenter) => {
      this.recorded(presenter.rotate(piece));
      presenter.resolutionDone();
    });
  }

  whenRemoving(piece: PieceId): this {
    return this.played((presenter) => {
      this.recorded(presenter.remove(piece));
      presenter.resolutionDone();
    });
  }

  whenUndoing(): this {
    return this.played((presenter) => presenter.undo());
  }

  whenRedoing(): this {
    return this.played((presenter) => presenter.redo());
  }

  // THEN
  /** The sound of each applied move, in order (`null` for a silent one). */
  thenTheMovesSounded(...sounds: (AudioEffectCue | null)[]): this {
    expect(this.sounds).toEqual(sounds);
    return this;
  }

  thenTheElapsedTimeIs(ms: number): this {
    expect(this.presenter().durationMs).toBe(ms);
    return this;
  }

  /** The pieces still in the tray, by id. */
  thenTheTrayHolds(...pieces: PieceId[]): this {
    expect(this.presenter().view.tray.map(({ id }) => id)).toEqual(pieces);
    return this;
  }

  /** The pieces on the figure, by id and the cell each is anchored on. */
  thenThePlacedPiecesAre(...placed: (readonly [PieceId, FitCell])[]): this {
    expect(
      this.presenter().view.placed.map(({ id, anchor }) => [id, anchor.key()]),
    ).toEqual(placed.map(([id, cell]) => [id, this.coordOf(cell).key()]));
    return this;
  }

  /** The figure's cell shows the piece covering it. */
  thenTheCellShows(cell: FitCell, piece: PieceId | undefined): this {
    const key = this.coordOf(cell).key();
    const shown = this.presenter().view.board.find(
      ({ coord }) => coord.key() === key,
    );
    expect(shown).toBeDefined();
    expect(shown?.pieceId).toBe(piece);
    return this;
  }

  thenTheScreenShows(view: {
    moveCount?: number;
    canUndo?: boolean;
    canRedo?: boolean;
  }): this {
    expect(this.presenter().view).toEqual(expect.objectContaining(view));
    return this;
  }

  /** The piece in the tray is turned this many steps. */
  thenTheTrayPieceIsTurned(piece: PieceId, steps: number): this {
    const shown = this.presenter().view.tray.find(({ id }) => id === piece);
    expect(shown).toBeDefined();
    expect(shown?.rotation).toBe(steps);
    expect(shown?.cells).not.toEqual(shown?.baseCells);
    return this;
  }

  /** Each preview, in order: whether it fits and the cells it covers. */
  thenThePreviewsWere(
    ...previews: (readonly [boolean, readonly FitTarget[]])[]
  ): this {
    this.presenter();
    expect(this.previews).toEqual(
      previews.map(([valid, cells]) => ({
        valid,
        cells: cells.map((cell) => this.coordOf(cell).key()),
      })),
    );
    return this;
  }

  protected start(): FitGamePresenter {
    const position = FitGameMother.aFitGame({
      figure: this.figure,
      pieces: this.pieces,
    });
    if (position.geometry !== 'hexagonal') {
      throw new Error('The Fit screen plays the hexagonal board');
    }
    this.cells = position.cells;
    return new FitGamePresenter(
      position.game,
      LEVEL_ID,
      this.finishGame,
      {
        apply: this.applyMove(),
        undo: this.undoMove(),
        redo: this.redoMove(),
        pause: this.pauseGame(),
      },
      this.clock,
      this.texts,
    );
  }

  /** Keeps the sound of an applied move and the reason of a rejected one. */
  private recorded(outcome: FitMoveOutcome): void {
    if (outcome.kind === 'applied') this.sounds.push(outcome.sound);
    this.rejected(outcome.kind === 'rejected' ? outcome.reason : null);
  }

  private coordOf(target: FitTarget): HexCoord {
    if (target === 'outside the figure') return OUTSIDE;
    const coord = this.cells.get(target);
    if (coord === undefined) throw new Error(`No cell named ${target}`);
    return coord;
  }
}
