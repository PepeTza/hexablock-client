import {
  LinesGamePresenter,
  type LinesPlacement,
} from '@adapters/presentation/hexa-lines/lines-game-presenter';
import type { ICoord } from '@domain/engine/geometry/coord';
import { HexCoord } from '@domain/engine/hex/hex-coord';

import type { FinishingPresenter } from './game-presenter-test-api';
import { GamePresenterTestAPI } from './game-presenter-test-api';
import {
  type CellAt,
  LinesGameMother,
  MONOMINO,
  PENTOMINO,
} from '../lines-game/lines-game-mother';
import {
  type LineGeometry,
  type LinesPosition,
  LinesPositionMother,
} from '../lines-game/lines-position-mother';

/** A cell of the position by its role, or `[q, r]` on a hexagonal game. */
export type LinesTarget = 'the gap' | 'the near end' | CellAt;

/** What a preview showed, by cell keys. */
interface Preview {
  readonly valid: boolean;
  readonly cells: readonly string[];
  readonly clearing: readonly string[];
}

/**
 * The presenter seen without its coordinate type, which differs between the
 * hexagonal board and the two-cell line: cells are named by target.
 */
interface LinesScreen extends FinishingPresenter {
  readonly score: number;
  readonly streak: number;
  /** The game's state and board objects, to tell whether they changed. */
  readonly identity: readonly unknown[];
  readonly delivered: number;
  readonly cleared: readonly string[];
  keyOf(target: LinesTarget): string;
  occupied(target: LinesTarget): boolean;
  placedColorIndex(target: LinesTarget): number | undefined;
  trayColorIndex(slot: number): number;
  preview(slot: number, target: LinesTarget): Preview;
  place(slot: number, target: LinesTarget): LinesPlacement | null;
  /** Places the first piece that fits anywhere; `false` when none does. */
  placeAnyFittingPiece(): boolean;
}

type Setup =
  | { readonly kind: 'position'; readonly geometry: LineGeometry }
  | { readonly kind: 'monominoes' }
  | { readonly kind: 'pentominoes' };

/** A bound on the defeat loop, so a regression fails instead of hanging. */
const MAX_PLACEMENTS = 80;
/** How many slots the tray of every game here has. */
const TRAY_SLOTS = 3;

/**
 * Testing API: the Hexa Lines screen's presenter (RN-08 to RN-13, CU-07),
 * with the placement preview it draws while dragging (D3 of #281). `given`
 * records a line one cell short (on the hexagonal board or the two-cell
 * line, from `LinesPositionMother`) or a hexagonal game dealing only
 * monominoes or only pentominoes (from `LinesGameMother`); `when` starts it
 * behind its presenter and previews and places pieces; `then` checks the
 * previews, the board, the slots and the counters.
 */
export class LinesPresenterTestAPI extends GamePresenterTestAPI<LinesScreen> {
  private setup: Setup = { kind: 'monominoes' };
  private highScore: number | null = null;
  private readonly placements: (LinesPlacement | null)[] = [];
  private readonly previews: Preview[] = [];
  private identityBefore: readonly unknown[] | undefined;

  // GIVEN
  /** A line full but for one cell, the gap, on `geometry`. */
  givenALineOneCellShort(geometry: LineGeometry): this {
    this.setup = { kind: 'position', geometry };
    return this;
  }

  /** A hexagonal game whose tray deals only monominoes. */
  givenOnlyMonominoesAreDealt(): this {
    this.setup = { kind: 'monominoes' };
    return this;
  }

  givenOnlyPentominoesAreDealt(): this {
    this.setup = { kind: 'pentominoes' };
    return this;
  }

  /** The high score saved before this game started. */
  givenTheSavedHighScoreIs(highScore: number): this {
    this.highScore = highScore;
    return this;
  }

  // WHEN
  /** The player drags the slot's piece over `target` without dropping it. */
  whenPreviewing(slot: number, target: LinesTarget): this {
    return this.played((presenter) => {
      this.identityBefore ??= presenter.identity;
      this.previews.push(presenter.preview(slot, target));
    });
  }

  /** Places the piece and the screen finishes showing the move (RN-06). */
  whenPlacing(slot: number, target: LinesTarget): this {
    return this.played((presenter) => {
      this.placements.push(presenter.place(slot, target));
      presenter.resolutionDone();
    });
  }

  /** Places the piece while the screen is still showing the last move. */
  whenPlacingBeforeTheResolutionIsShown(
    slot: number,
    target: LinesTarget,
  ): this {
    return this.played((presenter) =>
      this.placements.push(presenter.place(slot, target)),
    );
  }

  whenPiecesArePlayedUntilNoneFits(): this {
    return this.played((presenter) => {
      for (let step = 0; step < MAX_PLACEMENTS; step++) {
        if (!presenter.placeAnyFittingPiece()) return;
      }
    });
  }

  // THEN
  /** Whether each placement was applied, in order. */
  thenTheAnswersWere(...answers: boolean[]): this {
    this.presenter();
    expect(this.placements.map((placement) => placement !== null)).toEqual(
      answers,
    );
    return this;
  }

  /** What the last placement returned to the screen. */
  thenTheLastPlacementWas(expected: Partial<LinesPlacement>): this {
    this.presenter();
    expect(this.placements.at(-1)).toEqual(expect.objectContaining(expected));
    return this;
  }

  /** Which placements announced a new record, in order. */
  thenTheRecordWasAnnouncedOn(...announced: boolean[]): this {
    this.presenter();
    expect(this.placements.map((placement) => placement?.newRecord)).toEqual(
      announced,
    );
    return this;
  }

  /** The last preview: whether it fits, its cells and the line it clears. */
  thenThePreviewIs(
    valid: boolean,
    cells: readonly LinesTarget[],
    clearing: 'the line' | 'nothing',
  ): this {
    const presenter = this.presenter();
    expect(this.previews.at(-1)).toEqual({
      valid,
      cells: cells.map((cell) => presenter.keyOf(cell)),
      clearing: clearing === 'the line' ? presenter.cleared : [],
    });
    return this;
  }

  /** Previewing changed nothing: same state and board, no event. */
  thenTheGameIsUntouched(): this {
    const presenter = this.presenter();
    expect(this.identityBefore).toBeDefined();
    presenter.identity.forEach((part, index) =>
      expect(part).toBe(this.identityBefore?.[index]),
    );
    expect(presenter.delivered).toBe(0);
    return this;
  }

  thenTheCellIsTaken(target: LinesTarget, taken: boolean): this {
    expect(this.presenter().occupied(target)).toBe(taken);
    return this;
  }

  thenThePlacedColorOf(
    target: LinesTarget,
    colorIndex: number | undefined,
  ): this {
    expect(this.presenter().placedColorIndex(target)).toBe(colorIndex);
    return this;
  }

  thenTheTrayColorsAre(...colors: number[]): this {
    expect(
      colors.map((_, slot) => this.presenter().trayColorIndex(slot)),
    ).toEqual(colors);
    return this;
  }

  thenTheCountersAre(counters: { score?: number; streak?: number }): this {
    const { score, streak } = this.presenter();
    expect({ score, streak }).toEqual(expect.objectContaining(counters));
    return this;
  }

  protected start(): LinesScreen {
    if (this.setup.kind === 'position') {
      const position = LinesPositionMother.aLineOneCellShort({
        geometry: this.setup.geometry,
      });
      return position.geometry === 'hexagonal'
        ? this.screenOf(position, hexagonal)
        : this.screenOf(position, () => {
            throw new Error('The two-cell line names cells by role');
          });
    }
    const game = LinesGameMother.aLinesGame({
      shapeWeights: [
        [this.setup.kind === 'monominoes' ? MONOMINO : PENTOMINO, 1_000_000],
      ],
    });
    return this.screenOf({ game, cleared: [] }, hexagonal);
  }

  private screenOf<TCoord extends ICoord>(
    position: Pick<LinesPosition<TCoord>, 'game' | 'cleared'> &
      Partial<Pick<LinesPosition<TCoord>, 'gap' | 'nearEnd'>>,
    atCell: (cell: CellAt) => TCoord,
  ): LinesScreen {
    const { game } = position;
    const presenter = new LinesGamePresenter(
      game,
      this.finishGame,
      { apply: this.applyMove(), pause: this.pauseGame() },
      this.clock,
      this.highScore,
    );
    let delivered = 0;
    game.subscribe(() => delivered++);
    const coordOf = (target: LinesTarget): TCoord => {
      if (typeof target !== 'string') return atCell(target);
      const coord = target === 'the gap' ? position.gap : position.nearEnd;
      if (coord === undefined) throw new Error(`No cell is ${target}`);
      return coord;
    };
    const firstFit = () => {
      for (let slot = 0; slot < TRAY_SLOTS; slot++) {
        for (const cell of game.board.shape.coords) {
          if (presenter.preview(slot, cell).valid) return { slot, cell };
        }
      }
      return null;
    };
    return {
      controls: presenter.controls,
      onFinished: (listener) => presenter.onFinished(listener),
      retryFinish: () => presenter.retryFinish(),
      resolutionDone: () => presenter.resolutionDone(),
      get score() {
        return presenter.view.score;
      },
      get streak() {
        return presenter.view.streak;
      },
      get identity() {
        return [game.state, game.board];
      },
      get delivered() {
        return delivered;
      },
      cleared: position.cleared.map((cell) => cell.key()),
      keyOf: (target) => coordOf(target).key(),
      occupied: (target) => !game.board.isEmpty(coordOf(target)),
      placedColorIndex: (target) => presenter.placedColorIndex(coordOf(target)),
      trayColorIndex: (slot) => presenter.trayColorIndex(slot),
      preview: (slot, target) => {
        const { valid, cells, clearing } = presenter.preview(
          slot,
          coordOf(target),
        );
        return {
          valid,
          cells: cells.map((cell) => cell.key()),
          clearing: clearing.map((cell) => cell.key()),
        };
      },
      place: (slot, target) => presenter.place(slot, coordOf(target)),
      placeAnyFittingPiece: () => {
        const fit = firstFit();
        if (fit === null) return false;
        const placed = presenter.place(fit.slot, fit.cell);
        presenter.resolutionDone();
        return placed !== null;
      },
    };
  }
}

function hexagonal([q, r]: CellAt): HexCoord {
  return new HexCoord(q, r);
}
