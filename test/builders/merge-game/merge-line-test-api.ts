import type { IMergeable } from '@domain/engine/board/mergeable';
import type { DomainEvent } from '@domain/engine/events/domain-event';
import type { ICoord } from '@domain/engine/geometry/coord';

import {
  type AnyMergeLine,
  type LetterLineOverrides,
  type LineCell,
  type LineGeometry,
  type MergeLine,
  MergeLineMother,
  type NumberLineOverrides,
} from './merge-line-mother';

type LineKind =
  | { readonly kind: 'aNumberLine'; readonly data: NumberLineOverrides }
  | { readonly kind: 'aLetterLine'; readonly data: LetterLineOverrides };

/** What one slide left behind, kept in primitives whatever the cell type. */
interface Outcome {
  /** 'applied', or the reason the slide was rejected. */
  readonly result: string;
  readonly line: readonly LineCell<string>[];
  readonly score: number;
  readonly targetReached: boolean;
  readonly status: string;
  readonly events: readonly DomainEvent[];
  /** Each `TileMoved`, as positions on the line from its near end. */
  readonly moves: readonly { readonly from: number; readonly to: number }[];
}

/**
 * Testing API: the Hexa Merge rules on a straight line, played the same way
 * in any geometry (RNF-01, RNF-14). `given` records the geometry and the
 * line; `when` asks the Mother for it and slides towards the far end; `then`
 * reads the line from its cells, never from coordinates.
 */
export class MergeLineTestAPI {
  private line: LineKind;
  private outcome: Outcome | null = null;

  constructor(geometry: LineGeometry) {
    this.line = { kind: 'aNumberLine', data: { geometry } };
  }

  // GIVEN
  /** Tiles from the near end; `null` leaves a cell empty. */
  givenTheLine(...tiles: LineCell<number>[]): this {
    return this.withNumbers({ tiles });
  }

  givenTheNextTileIs(value: number): this {
    return this.withNumbers({ nextTile: value });
  }

  givenTheTargetTile(value: number): this {
    return this.withNumbers({ targetTile: value });
  }

  /** Letters replace the number line; number givens cannot be mixed in. */
  givenTheLetters(...letters: LineCell<string>[]): this {
    if (
      this.line.kind === 'aNumberLine' &&
      Object.keys(this.line.data).length > 1
    )
      throw new Error('MergeLineTestAPI: the line already holds numbers');
    this.line = {
      kind: 'aLetterLine',
      data: { geometry: this.line.data.geometry, letters },
    };
    return this;
  }

  // WHEN
  whenSlidingTowardsTheFarEnd(): this {
    this.outcome =
      this.line.kind === 'aNumberLine'
        ? slide(MergeLineMother.aNumberLine(this.line.data), (tile) =>
            String(tile.value),
          )
        : slide(
            MergeLineMother.aLetterLine(this.line.data),
            (tile) => tile.letter,
          );
    return this;
  }

  // THEN
  thenTheSlideIsApplied(): this {
    expect(this.result().result).toBe('applied');
    return this;
  }

  thenTheSlideIsRejectedAsNoTileMoved(): this {
    expect(this.result().result).toBe('no-tiles-moved');
    return this;
  }

  /** The last cells of the line, read towards the far end. */
  thenTheLineEndsWith(...cells: (number | string)[]): this {
    expect(this.result().line.slice(-cells.length)).toEqual(cells.map(String));
    return this;
  }

  /** The whole line, from the near end; `null` is an empty cell. */
  thenTheLineReads(...cells: LineCell<number | string>[]): this {
    expect(this.result().line).toEqual(
      cells.map((cell) => (cell === null ? null : String(cell))),
    );
    return this;
  }

  thenTheScoreIs(score: number): this {
    expect(this.result().score).toBe(score);
    return this;
  }

  thenTilesMergedTimes(count: number): this {
    expect(this.eventsOfType('TileMerged')).toHaveLength(count);
    return this;
  }

  /** The moves are listed from the far end, where the first tile lands. */
  thenTheTilesMoved(...moves: readonly (readonly [number, number])[]): this {
    expect(this.result().moves).toEqual(
      moves.map(([from, to]) => ({ from, to })),
    );
    return this;
  }

  thenOneTileSpawns(): this {
    expect(this.eventsOfType('TileSpawned')).toHaveLength(1);
    return this;
  }

  thenNoTileSpawns(): this {
    expect(this.eventsOfType('TileSpawned')).toHaveLength(0);
    return this;
  }

  thenTheTargetIsAnnounced(): this {
    expect(this.eventsOfType('TargetReached')).toHaveLength(1);
    return this;
  }

  thenTheTargetIsMarkedReached(): this {
    expect(this.result().targetReached).toBe(true);
    return this;
  }

  thenTheGameIsStillPlaying(): this {
    expect(this.result().status).toBe('playing');
    return this;
  }

  private withNumbers(overrides: NumberLineOverrides): this {
    if (this.line.kind !== 'aNumberLine')
      throw new Error('MergeLineTestAPI: the line already holds letters');
    this.line = {
      kind: 'aNumberLine',
      data: { ...this.line.data, ...overrides },
    };
    return this;
  }

  private eventsOfType(type: string): readonly DomainEvent[] {
    return this.result().events.filter((event) => event.type === type);
  }

  private result(): Outcome {
    if (this.outcome === null)
      throw new Error(
        'MergeLineTestAPI: call whenSlidingTowardsTheFarEnd() first',
      );
    return this.outcome;
  }
}

/** Narrows the line to its geometry, so its cells keep their own type. */
function slide<TCell extends IMergeable<TCell>, TTarget>(
  line: AnyMergeLine<TCell, TTarget>,
  show: (cell: TCell) => string,
): Outcome {
  // The cases look the same on purpose: each one narrows the union to a
  // single coordinate type, which `slideOn` needs (`GameEngine` is invariant
  // in its coordinate).
  switch (line.geometry) {
    case 'hexagonal':
      return slideOn(line, show);
    case 'square':
      return slideOn(line, show);
  }
}

function slideOn<
  TCoord extends ICoord,
  TCell extends IMergeable<TCell>,
  TTarget,
>(
  line: MergeLine<TCoord, TCell, TTarget>,
  show: (cell: TCell) => string,
): Outcome {
  const events: DomainEvent[] = [];
  const moves: { from: number; to: number }[] = [];
  const position = (coord: TCoord) =>
    line.cells.findIndex((cell) => cell.key() === coord.key());
  line.game.subscribe((event) => {
    events.push(event);
    if (event.type === 'TileMoved') {
      moves.push({ from: position(event.from), to: position(event.to) });
    }
  });
  const result = line.game.applyMove({ direction: line.towardsTheFarEnd });
  if (result.kind === 'applied') line.game.resolutionDone();
  return {
    result: result.kind === 'applied' ? 'applied' : result.reason,
    line: line.cells.map((coord) => {
      const cell = line.game.board.cellAt(coord);
      return cell === undefined ? null : show(cell);
    }),
    score: line.game.state.score,
    targetReached: line.game.state.targetReached,
    status: line.game.status,
    events,
    moves,
  };
}
