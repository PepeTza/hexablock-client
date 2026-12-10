import {
  cell,
  type DealingGame,
  type DealingOverrides,
  GameSessionMother,
} from './game-session-mother';

/** A cell of the board, as `[q, r]`. */
export type CellAt = readonly [number, number];

/** Every cell the tests play on, in this order. */
const CELLS: readonly CellAt[] = [
  [0, 0],
  [1, 0],
  [0, 1],
  [-1, 0],
];

/**
 * Testing API: sessions of the engine whose rules deal pieces from a source
 * saved in the state (`SourcedGameRules` under `GameEngine`). `given` records
 * the source and the earlier moves; `when` asks the Mother for the game (or
 * two of them) and plays; `then` compares the trays.
 */
export class DealingGameTestAPI {
  private readonly data: {
    -readonly [K in keyof DealingOverrides]: DealingOverrides[K];
  } = {};
  private readonly earlier: CellAt[] = [];

  private game: DealingGame | null = null;
  private trayBefore: readonly string[] = [];
  private trayAfterUndo: readonly string[] = [];
  private undoAccepted = false;
  private previewKind: string | null = null;
  private otherTray: readonly string[] = [];

  // GIVEN
  givenThePieces(pieces: readonly string[]): this {
    this.data.pieces = pieces;
    return this;
  }

  givenARandomPool(pool: readonly string[], seed: number): this {
    this.data.randomPool = pool;
    this.data.seed = seed;
    return this;
  }

  givenOneUndoPerMove(): this {
    this.data.undo = 'singleUndo';
    return this;
  }

  givenTheyPlayed(...cells: readonly CellAt[]): this {
    this.earlier.push(...cells);
    return this;
  }

  // WHEN
  whenPlaying(...cells: readonly CellAt[]): this {
    const game = this.ready();
    cells.forEach((at) => play(game, at));
    return this;
  }

  whenPreviewingThenPlayingAnother(preview: CellAt, played: CellAt): this {
    const game = this.ready();
    this.previewKind = game.preview({ cell: cell(...preview) }).kind;
    play(game, played);
    return this;
  }

  /** Undoes the last move and plays it again. */
  whenUndoingAndReplayingTheLastMove(): this {
    const game = this.ready();
    const last = this.earlier.at(-1) ?? ([0, 0] as const);
    this.undoAccepted = game.undo();
    this.trayAfterUndo = game.state.tray;
    play(game, last);
    return this;
  }

  /**
   * Two games with the same seed play every cell; before each move the second
   * one previews every cell.
   */
  whenTwoGamesWithTheSameSeedPlayAndOnePreviewsEveryMove(): this {
    const plain = this.ready();
    const previewed = GameSessionMother.aDealingGame(this.data);
    for (const at of CELLS) {
      play(plain, at);
      CELLS.forEach((other) => previewed.preview({ cell: cell(...other) }));
      play(previewed, at);
    }
    this.otherTray = previewed.state.tray;
    return this;
  }

  // THEN
  thenTheTrayIs(tray: readonly string[]): this {
    expect(this.played().state.tray).toEqual(tray);
    return this;
  }

  thenTheTrayHas(count: number): this {
    expect(this.played().state.tray).toHaveLength(count);
    return this;
  }

  thenEveryPieceComesFrom(pool: readonly string[]): this {
    this.played().state.tray.forEach((piece) => expect(pool).toContain(piece));
    return this;
  }

  thenThePreviewIsApplied(): this {
    expect(this.previewKind).toBe('applied');
    return this;
  }

  thenTheUndoTookBackThePieceDealt(): this {
    expect(this.undoAccepted).toBe(true);
    expect(this.trayAfterUndo).toEqual(this.trayBefore.slice(0, -1));
    return this;
  }

  thenTheSamePiecesAreDealtAgain(): this {
    expect(this.played().state.tray).toEqual(this.trayBefore);
    return this;
  }

  thenBothGamesDealtTheSamePieces(): this {
    expect(this.otherTray).toEqual(this.played().state.tray);
    return this;
  }

  // Helpers
  private ready(): DealingGame {
    if (this.game !== null) return this.game;
    const game = GameSessionMother.aDealingGame(this.data);
    this.earlier.forEach((at) => play(game, at));
    this.trayBefore = game.state.tray;
    this.game = game;
    return game;
  }

  private played(): DealingGame {
    if (this.game === null) {
      throw new Error('DealingGameTestAPI: call a when… method first');
    }
    return this.game;
  }
}

/** Plays a mark on `at` and lets its resolution finish. */
function play(game: DealingGame, [q, r]: CellAt): void {
  game.applyMove({ cell: cell(q, r) });
  game.resolutionDone();
}
