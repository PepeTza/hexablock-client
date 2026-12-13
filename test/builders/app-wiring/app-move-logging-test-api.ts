import type { FitGamePresenter } from '@adapters/presentation/hexa-fit/fit-game-presenter';
import type { MergeGamePresenter } from '@adapters/presentation/hexa-merge/merge-game-presenter';
import type { LevelDefinition } from '@domain/content/level-definition';
import { HexDirection } from '@domain/engine/hex/hex-geometry';
import type { HexCoord } from '@domain/engine/hex/hex-coord';
import type { GameId } from '@domain/progress/player-progress';
import { FIT_LEVELS } from '@frameworks/fit-levels';
import { SORT_LEVELS } from '@frameworks/sort-levels';

import type { LogEntry } from '../fakes/recording-logger';
import { AppTestAPI } from './app-test-api';

/** How many tries a game gets to find a move that is accepted. */
const MAX_TRIES = 60;

/** The first level of a bundled list, which every app has. */
function firstOf(levels: readonly LevelDefinition[]): LevelDefinition {
  const [first] = levels;
  if (first === undefined) throw new Error('The app bundles no level');
  return first;
}

/**
 * Testing API: the moves of the app wired by the composition root, to see
 * what they log (HU11, RNF-04). `when` plays a move in a variant through
 * its presenter, as the screen does; `then` reads the logger's entries.
 */
export class AppMoveLoggingTestAPI extends AppTestAPI {
  // WHEN
  async whenALinesMoveIsPlayed(): Promise<this> {
    this.wire();
    const game = await this.startLinesGame();
    for (const slot of [0, 1, 2]) {
      for (const { coord } of game.view.board) {
        if (game.place(slot, coord)) {
          game.resolutionDone();
          return this;
        }
      }
    }
    throw new Error('No Lines move was accepted');
  }

  async whenAMergeMoveIsPlayed(): Promise<this> {
    this.wire();
    this.mergeSlide(await this.startMergeGame());
    return this;
  }

  async whenAMergeMoveIsUndone(): Promise<this> {
    this.wire();
    const game = await this.startMergeGame();
    this.mergeSlide(game);
    game.undo();
    return this;
  }

  async whenAFitMoveIsPlayed(): Promise<this> {
    this.wire();
    this.fitPlace(await this.startFitLevel(firstOf(FIT_LEVELS)));
    return this;
  }

  async whenAFitMoveIsUndone(): Promise<this> {
    this.wire();
    const game = await this.startFitLevel(firstOf(FIT_LEVELS));
    this.fitPlace(game);
    game.undo();
    return this;
  }

  async whenAFitMoveIsRedone(): Promise<this> {
    this.wire();
    const game = await this.startFitLevel(firstOf(FIT_LEVELS));
    this.fitPlace(game);
    game.undo();
    game.redo();
    return this;
  }

  async whenASortMoveIsPlayed(): Promise<this> {
    this.wire();
    const game = await this.startSortLevel(firstOf(SORT_LEVELS));
    for (const { coord } of game.view.board) {
      if (game.place(coord).kind === 'placed') return this;
    }
    throw new Error('No Sort move was accepted');
  }

  async whenALinesGameIsPausedAndResumed(): Promise<this> {
    this.wire();
    const { controls } = await this.startLinesGame();
    controls.pause();
    controls.resume();
    return this;
  }

  async whenASortGameIsPausedAndResumed(): Promise<this> {
    this.wire();
    const { controls } = await this.startSortLevel(firstOf(SORT_LEVELS));
    controls.pause();
    controls.resume();
    return this;
  }

  // THEN
  /** The use case was logged for the game, with its id and nothing of the move. */
  thenTheLogShows(useCase: string, gameId: GameId): this {
    const entries = this.executed(useCase);
    expect(entries.length).toBeGreaterThan(0);
    entries.forEach(({ context }) =>
      expect(context).toMatchObject({ useCase, input: { gameId } }),
    );
    return this;
  }

  /** The use case was logged once per action, in order, with the game's id. */
  thenTheLogShowsTheActions(
    useCase: string,
    gameId: GameId,
    ...actions: readonly string[]
  ): this {
    const entries = this.executed(useCase);
    expect(entries).toHaveLength(actions.length);
    entries.forEach(({ context }, index) =>
      expect(context).toMatchObject({
        input: { gameId, action: actions[index] },
      }),
    );
    return this;
  }

  thenTheLogHasNothingFor(useCase: string): this {
    expect(this.executed(useCase)).toEqual([]);
    return this;
  }

  private executed(useCase: string): readonly LogEntry[] {
    return this.logger
      .entries()
      .filter(({ message }) => message === `${useCase} executed`);
  }

  private mergeSlide(game: MergeGamePresenter<HexCoord>): void {
    for (let turn = 0; turn < MAX_TRIES; turn += 1) {
      const direction = Object.values(HexDirection)[turn % 6];
      if (direction !== undefined && game.slide(direction)) {
        game.resolutionDone();
        return;
      }
    }
    throw new Error('No Merge move was accepted');
  }

  private fitPlace(game: FitGamePresenter<HexCoord>): void {
    for (const { id } of game.view.tray) {
      for (const { coord } of game.view.board) {
        if (game.place(id, coord).kind === 'applied') {
          game.resolutionDone();
          return;
        }
      }
    }
    throw new Error('No Fit move was accepted');
  }
}
