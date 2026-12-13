import type { ICoord } from '@domain/engine/geometry/coord';
import type { LinesEvent } from '@domain/variants/hexa-lines/resolve-lines';

import {
  type AnyLinesPosition,
  type HexAxisName,
  type LineGeometry,
  type LineOneCellShortOverrides,
  type LinesPosition,
  LinesPositionMother,
} from './lines-position-mother';

type PositionKind = 'aLineOneCellShort' | 'threeCrossingLinesOneCellShort';

/** How the gap is filled: alone, followed by a second piece, or previewed first. */
type Play = 'fill' | 'fill-then-play-again' | 'preview-then-fill';

/** A `LineCleared` event in primitives. */
interface ClearedEvent {
  readonly linesCleared: number;
  readonly cells: readonly string[];
}

/** What the placements left behind, kept in primitives whatever the coordinate. */
interface Outcome {
  readonly results: readonly string[];
  readonly clearedEmpty: boolean;
  readonly nearEndTaken: boolean;
  readonly survivorsTaken: boolean;
  /** The cells named by each `LineCleared` event, as keys. */
  readonly events: readonly ClearedEvent[];
  /** The `LinesResolved` event of each applied placement. */
  readonly resolved: readonly { combo: number; streak: number }[];
  /** What the preview announced, when the gap was previewed first. */
  readonly preview: {
    readonly result: string;
    readonly events: readonly ClearedEvent[];
    readonly score: number;
  } | null;
  /** The cells that were to be cleared, as keys. */
  readonly cleared: readonly string[];
  readonly score: number;
  readonly streak: number;
}

/**
 * Testing API: clearing lines in Hexa Lines (RN-09, D-08) from a fixed
 * position, in any geometry. `given` records the position; `when` asks the
 * Mother for it and fills the gap with a monomino (and optionally plays a
 * second one); `then` reads cells as keys, never as coordinates.
 */
export class LinesPositionTestAPI {
  private kind: PositionKind = 'aLineOneCellShort';
  private readonly data: {
    -readonly [
      K in keyof LineOneCellShortOverrides
    ]: LineOneCellShortOverrides[K];
  } = {};
  private outcome: Outcome | null = null;

  constructor(geometry: LineGeometry = 'hexagonal') {
    this.data.geometry = geometry;
  }

  // GIVEN
  givenTheLineRunsAlongAxis(axis: HexAxisName): this {
    this.data.axis = axis;
    return this;
  }

  givenAStreakOf(streak: number): this {
    this.data.streak = streak;
    return this;
  }

  givenThreeLinesCrossAtTheGap(): this {
    this.kind = 'threeCrossingLinesOneCellShort';
    return this;
  }

  // WHEN
  whenAPieceFillsTheGap(): this {
    this.outcome = playOn(this.position(), 'fill');
    return this;
  }

  /** Previews the piece that fills the gap, then plays it. */
  whenAPieceFillingTheGapIsPreviewedThenPlayed(): this {
    this.outcome = playOn(this.position(), 'preview-then-fill');
    return this;
  }

  /** Fills the gap, then plays another piece on the emptied line. */
  whenAPieceFillsTheGapAndAnotherIsPlayedOnTheLine(): this {
    this.outcome = playOn(this.position(), 'fill-then-play-again');
    return this;
  }

  // THEN
  thenEveryPlacementIsApplied(): this {
    expect(this.played().results.every((result) => result === 'applied')).toBe(
      true,
    );
    return this;
  }

  thenTheLinesAreEmpty(): this {
    expect(this.played().clearedEmpty).toBe(true);
    return this;
  }

  /** One `LineCleared` event names every cleared cell exactly once. */
  thenOneEventNamesEachClearedCellOnce(linesCleared = 1): this {
    const { events, cleared } = this.played();
    expect(events).toHaveLength(1);
    expect(events[0]?.linesCleared).toBe(linesCleared);
    expect(events[0]?.cells).toHaveLength(cleared.length);
    expect(new Set(events[0]?.cells)).toEqual(new Set(cleared));
    return this;
  }

  /** The event lists the line's cells from its near end. */
  thenTheEventListsTheCellsInLineOrder(): this {
    expect(this.played().events[0]?.cells).toEqual(this.played().cleared);
    return this;
  }

  /** The preview announced the very clear, events and score the play made. */
  thenThePreviewAnnouncedThePlay(): this {
    const { preview, events, score } = this.played();
    expect(preview).toEqual({ result: 'applied', events, score });
    return this;
  }

  /** The second piece cleared nothing: only the first placement's event. */
  thenOnlyTheFirstPlacementClearsALine(): this {
    expect(this.played().events).toHaveLength(1);
    return this;
  }

  thenTheCellsOutsideTheLinesAreStillTaken(): this {
    expect(this.played().survivorsTaken).toBe(true);
    return this;
  }

  thenTheSecondPieceStaysOnTheLine(): this {
    expect(this.played().nearEndTaken).toBe(true);
    return this;
  }

  /** One `LinesResolved` per applied placement, in order, as `[combo, streak]`. */
  thenThePlacementsResolved(
    ...resolved: readonly (readonly [number, number])[]
  ): this {
    expect(this.played().resolved).toEqual(
      resolved.map(([combo, streak]) => ({ combo, streak })),
    );
    return this;
  }

  thenTheScoreIs(score: number): this {
    expect(this.played().score).toBe(score);
    return this;
  }

  thenTheStreakIs(streak: number): this {
    expect(this.played().streak).toBe(streak);
    return this;
  }

  private position(): AnyLinesPosition {
    return this.kind === 'threeCrossingLinesOneCellShort'
      ? LinesPositionMother.threeCrossingLinesOneCellShort()
      : LinesPositionMother.aLineOneCellShort(this.data);
  }

  private played(): Outcome {
    if (this.outcome === null)
      throw new Error('LinesPositionTestAPI: no piece was played');
    return this.outcome;
  }
}

/**
 * Both branches call the same `play`: checking `geometry` narrows the union
 * to one coordinate type, which the generic `play` needs to infer `TCoord`.
 */
function playOn(position: AnyLinesPosition, how: Play): Outcome {
  return position.geometry === 'hexagonal'
    ? play(position, how)
    : play(position, how);
}

function toClearedEvent<TCoord extends ICoord>(event: {
  readonly linesCleared: number;
  readonly cells: readonly TCoord[];
}): ClearedEvent {
  return {
    linesCleared: event.linesCleared,
    cells: event.cells.map((cell) => cell.key()),
  };
}

function clearedEvents<TCoord extends ICoord>(
  events: readonly LinesEvent<TCoord>[],
): ClearedEvent[] {
  return events.flatMap((event) =>
    event.type === 'LineCleared' ? [toClearedEvent(event)] : [],
  );
}

function play<TCoord extends ICoord>(
  { game, cleared, gap, nearEnd, survivors }: LinesPosition<TCoord>,
  how: Play,
): Outcome {
  const playAgain = how === 'fill-then-play-again';
  const events: ClearedEvent[] = [];
  const resolved: { combo: number; streak: number }[] = [];
  game.subscribe((event) => {
    if ('cells' in event && event.type === 'LineCleared') {
      events.push(toClearedEvent(event));
    }
    if (event.type === 'LinesResolved') {
      resolved.push({ combo: event.combo, streak: event.streak });
    }
  });
  const previewed =
    how === 'preview-then-fill' ? game.preview({ slot: 0, anchor: gap }) : null;
  const preview =
    previewed === null
      ? null
      : previewed.kind === 'applied'
        ? {
            result: previewed.kind,
            events: clearedEvents(previewed.events),
            score: previewed.state.score,
          }
        : { result: previewed.reason, events: [], score: 0 };
  const placements = playAgain
    ? [
        { slot: 0, anchor: gap },
        { slot: 1, anchor: nearEnd },
      ]
    : [{ slot: 0, anchor: gap }];
  const results = placements.map((move) => {
    const outcome = game.applyMove(move);
    if (outcome.kind !== 'applied') return outcome.reason;
    game.resolutionDone();
    return outcome.kind;
  });
  const taken = (cell: TCoord) => !game.board.isEmpty(cell);
  return {
    results,
    clearedEmpty: cleared
      .filter((cell) => !playAgain || cell.key() !== nearEnd.key())
      .every((cell) => !taken(cell)),
    nearEndTaken: taken(nearEnd),
    survivorsTaken: survivors.every(taken),
    events,
    resolved,
    preview,
    cleared: cleared.map((cell) => cell.key()),
    score: game.state.score,
    streak: game.state.streak,
  };
}
