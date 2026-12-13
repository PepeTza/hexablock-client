import type { GameOutcome } from '@domain/engine/events/domain-event';
import type { MoveOutcome } from '@domain/engine/game/game-rules';
import type {
  GameStatus,
  MoveResult,
} from '@domain/engine/game/session-states';

import {
  cell,
  type ColourGame,
  GameSessionMother,
  type NumberEvent,
  type NumberGame,
  type NumberGameOverrides,
  type UndoPolicy,
} from './game-session-mother';
import type { NumberScoring, NumberState } from './test-variants';

/** A session status reached before the action under test. */
export type ReachedStatus = Exclude<GameStatus, 'playing'>;

type EarlierAction =
  | {
      readonly kind: 'place';
      readonly at: readonly [number, number];
      readonly value: number;
      readonly finishResolution: boolean;
    }
  | { readonly kind: 'pause' | 'resume' | 'undo' | 'redo' };

type ExtraListener =
  | 'throws-per-event'
  | 'throws-the-original-error'
  | 'records'
  | 'records-the-status'
  | 'pauses-and-records-on-move-applied'
  | { readonly throwsOn: NumberEvent['type'] }
  | { readonly playsOn: readonly [number, number]; readonly value: number };

type ReportedError = {
  readonly message: string;
  readonly type: string;
  readonly value: number | null;
};
type Received = { readonly type: string; readonly value: number | null };
type State = Pick<NumberState, 'score' | 'moveCount' | 'placed'>;

/** Something a test can be refused with: an error class such as `RangeError`. */
type ErrorType = abstract new (...args: never[]) => Error;

/**
 * Testing API: playing a session of the generic engine (`GameEngine`) with the
 * number game (CU-02 to CU-06, D-22). `given` only records the configuration,
 * the extra listeners and the earlier actions; `when` asks the Mother for the
 * game, subscribes the listeners, replays the earlier actions and runs one
 * action, recording the events; `then` holds the assertions.
 */
export class GameSessionTestAPI {
  private readonly data: {
    -readonly [K in keyof NumberGameOverrides]: NumberGameOverrides[K];
  } = {};
  private reportListenerErrors = false;
  private readonly extraListeners: ExtraListener[] = [];
  private readonly earlier: EarlierAction[] = [];

  private game: NumberGame | null = null;
  private readonly events: NumberEvent[] = [];
  private eventsBeforeAction = 0;
  private readonly received: Received[] = [];
  private readonly actionListenerReceived: Received[] = [];
  private readonly reported: ReportedError[] = [];
  private readonly reportedErrors: unknown[] = [];
  private readonly thrownErrors: Error[] = [];
  private readonly statusSeen: GameStatus[] = [];
  private readonly originalListenerError = new RangeError('listener bug');
  private failure: unknown = null;
  private moveResult: MoveResult | null = null;
  private previewResult: MoveOutcome<NumberState> | null = null;
  private actionAccepted: boolean | null = null;
  private undosAccepted = 0;
  private undoAvailableBeforeGrant: boolean | null = null;
  private stateBeforeAction: NumberState | null = null;
  private readonly outcomesSeen: (GameOutcome | null)[] = [];
  private colourGame: ColourGame | null = null;
  private secondGame: NumberGame | null = null;

  // GIVEN
  givenABoardOfRadius(radius: number): this {
    this.data.radius = radius;
    return this;
  }

  givenTheScoringPolicy(scoring: NumberScoring): this {
    this.data.scoring = scoring;
    return this;
  }

  givenTheUndoPolicy(undo: UndoPolicy): this {
    this.data.undo = undo;
    return this;
  }

  givenListenerErrorsAreReported(): this {
    this.reportListenerErrors = true;
    return this;
  }

  givenAListenerThatThrowsOnEveryEvent(): this {
    this.extraListeners.push('throws-per-event');
    return this;
  }

  givenAListenerThatThrowsItsOwnError(): this {
    this.extraListeners.push('throws-the-original-error');
    return this;
  }

  givenAListenerThatRecordsTheEvents(): this {
    this.extraListeners.push('records');
    return this;
  }

  givenAListenerThatRecordsTheStatusOnMoveApplied(): this {
    this.extraListeners.push('records-the-status');
    return this;
  }

  givenAListenerThatPausesAndRecordsOnMoveApplied(): this {
    this.extraListeners.push('pauses-and-records-on-move-applied');
    return this;
  }

  givenAListenerThatThrowsOn(type: NumberEvent['type']): this {
    this.extraListeners.push({ throwsOn: type });
    return this;
  }

  givenAListenerThatPlaysOnMoveApplied(
    q: number,
    r: number,
    value: number,
  ): this {
    this.extraListeners.push({ playsOn: [q, r], value });
    return this;
  }

  /** A move fully played: applied and its resolution shown. */
  givenTheyPlaced(q: number, r: number, value: number): this {
    this.earlier.push({
      kind: 'place',
      at: [q, r],
      value,
      finishResolution: true,
    });
    return this;
  }

  /** A move applied whose resolution is still on screen. */
  givenTheyPlacedWithoutFinishingTheResolution(
    q: number,
    r: number,
    value: number,
  ): this {
    this.earlier.push({
      kind: 'place',
      at: [q, r],
      value,
      finishResolution: false,
    });
    return this;
  }

  givenTheyPaused(): this {
    this.earlier.push({ kind: 'pause' });
    return this;
  }

  givenTheyUndid(): this {
    this.earlier.push({ kind: 'undo' });
    return this;
  }

  givenTheyRedid(): this {
    this.earlier.push({ kind: 'redo' });
    return this;
  }

  /**
   * A radius-0 board (one cell) taken to `status`: resolving or finished by
   * the winning move, or paused.
   */
  givenTheSessionIs(status: ReachedStatus): this {
    this.givenABoardOfRadius(0);
    if (status === 'paused') return this.givenTheyPaused();
    if (status === 'resolving') {
      return this.givenTheyPlacedWithoutFinishingTheResolution(0, 0, 4);
    }
    return this.givenTheyPlaced(0, 0, 4);
  }

  /**
   * `status` reached with one move already in the history, so a refused undo
   * is refused because of the status: resolving and paused after a move on a
   * radius-1 board, finished by the winning move on a radius-0 board.
   */
  givenTheSessionIsAfterAMove(status: ReachedStatus): this {
    if (status === 'finished') return this.givenTheSessionIs('finished');
    if (status === 'resolving') {
      return this.givenTheyPlacedWithoutFinishingTheResolution(0, 0, 4);
    }
    return this.givenTheyPlaced(0, 0, 4).givenTheyPaused();
  }

  // WHEN
  whenTheGameStarts(): this {
    this.attempt(() => this.start());
    return this;
  }

  whenPlacing(q: number, r: number, value: number): this {
    const game = this.ready();
    this.attempt(() => {
      this.moveResult = game.applyMove({ cell: cell(q, r), value });
    });
    return this;
  }

  whenPreviewing(q: number, r: number, value: number): this {
    const game = this.ready();
    this.previewResult = game.preview({ cell: cell(q, r), value });
    return this;
  }

  whenPausing(): this {
    this.ready().pause();
    return this;
  }

  whenResuming(): this {
    this.ready().resume();
    return this;
  }

  whenTheResolutionIsDone(): this {
    this.ready().resolutionDone();
    return this;
  }

  whenUndoing(): this {
    this.actionAccepted = this.ready().undo();
    return this;
  }

  whenRedoing(): this {
    this.actionAccepted = this.ready().redo();
    return this;
  }

  /** Undoes, then redoes; `then` checks both were ignored. */
  whenUndoingAndRedoing(): this {
    const game = this.ready();
    const undone = game.undo();
    const redone = game.redo();
    this.actionAccepted = undone || redone;
    return this;
  }

  whenGrantingUndos(extra: number): this {
    const game = this.ready();
    this.attempt(() => game.grantUndo(extra));
    return this;
  }

  /** Grants one undo, then undoes as long as the game lets them. */
  whenGrantingAnUndoAndUndoingUntilRefused(): this {
    const game = this.ready();
    this.undoAvailableBeforeGrant = game.canUndo;
    game.grantUndo(1);
    let undos = 0;
    while (game.undo()) undos += 1;
    this.undosAccepted = undos;
    return this;
  }

  /** Each `pause`, `resume` or `resolutionDone` is the action under test. */
  whenCalling(action: 'pause' | 'resume' | 'resolutionDone'): this {
    this.ready()[action]();
    return this;
  }

  /** The recording listener stops listening between a pause and a resume. */
  whenPausingUnsubscribingAndResuming(): this {
    const game = this.ready();
    const unsubscribe = game.subscribe((event) =>
      this.received.push({ type: event.type, value: null }),
    );
    game.pause();
    unsubscribe();
    game.resume();
    return this;
  }

  /** Wins on a one-cell board through a pause, writing down the outcome at each step. */
  whenTheWinningMoveIsPlayedThroughAPause(): this {
    const game = this.givenABoardOfRadius(0).ready();
    this.outcomesSeen.push(game.outcome);
    game.applyMove({ cell: cell(0, 0), value: 4 });
    this.outcomesSeen.push(game.outcome);
    game.pause();
    this.outcomesSeen.push(game.outcome);
    game.resume();
    this.outcomesSeen.push(game.outcome);
    return this;
  }

  /** A colour game and a number game, on the same engine, each play a move. */
  whenTwoVariantsPlayOnTheSameEngine(): this {
    this.colourGame = GameSessionMother.aColourGame();
    this.colourGame.applyMove({ cell: cell(0, 0), colour: 'red' });
    this.whenPlacing(0, 0, 5);
    return this;
  }

  /** A second game with another scoring policy plays the same move. */
  whenTheSameMoveIsPlayedUnderTheScoring(scoring: NumberScoring): this {
    this.secondGame = GameSessionMother.aNumberGame({ ...this.data, scoring });
    this.secondGame.applyMove({ cell: cell(0, 0), value: 4 });
    return this;
  }

  // THEN
  thenTheCellHolds(q: number, r: number, value: number): this {
    expect(this.played().board.cellAt(cell(q, r))).toBe(value);
    return this;
  }

  thenTheCellIsEmpty(q: number, r: number): this {
    expect(this.played().board.isEmpty(cell(q, r))).toBe(true);
    return this;
  }

  thenTheBoardExposesNoMutators(): this {
    const board = this.played().board;
    const rejectMutators = () => {
      // @ts-expect-error ReadonlyBoard must not expose `place`
      void board.place;
      // @ts-expect-error ReadonlyBoard must not expose `remove`
      void board.remove;
    };
    expect(typeof rejectMutators).toBe('function');
    return this;
  }

  thenTheStateIs(state: State): this {
    expect(this.played().state).toEqual(state);
    return this;
  }

  thenTheStateIsUnchanged(): this {
    expect(this.played().state).toBe(this.stateBeforeAction);
    return this;
  }

  thenTheScoreIs(score: number): this {
    expect(this.played().state.score).toBe(score);
    return this;
  }

  thenTheMoveCountIs(count: number): this {
    expect(this.played().state.moveCount).toBe(count);
    return this;
  }

  thenTheStatusIs(status: GameStatus): this {
    expect(this.played().status).toBe(status);
    return this;
  }

  thenTheOutcomeIs(outcome: GameOutcome | null): this {
    expect(this.played().outcome).toBe(outcome);
    return this;
  }

  thenThePendingOutcomeIs(outcome: GameOutcome | null): this {
    expect(this.played().pendingOutcome).toBe(outcome);
    return this;
  }

  thenTheMoveIsApplied(
    points: number,
    pendingOutcome: GameOutcome | null = null,
  ): this {
    expect(withoutEvents(this.moveResult)).toEqual({
      kind: 'applied',
      points,
      pendingOutcome,
    });
    return this;
  }

  /** The applied result lists the variant events of that move alone. */
  thenTheMoveCarriesTheEvents(...events: readonly Received[]): this {
    const result = this.moveResult;
    expect(result?.kind).toBe('applied');
    expect(
      result?.kind === 'applied'
        ? result.events.map((event) => ({
            type: event.type,
            value: 'value' in event ? event.value : null,
          }))
        : [],
    ).toEqual(events);
    return this;
  }

  thenTheMoveIsRejectedFor(reason: string): this {
    expect(this.moveResult).toEqual({ kind: 'rejected', reason });
    return this;
  }

  thenThePreviewIsAppliedWorth(points: number): this {
    expect(this.previewResult).toMatchObject({ kind: 'applied', points });
    return this;
  }

  thenThePreviewIsRejectedFor(reason: string): this {
    expect(this.previewResult).toEqual({ kind: 'rejected', reason });
    return this;
  }

  thenTheActionFailsWith(message: string): this {
    expect(this.failure).toBeInstanceOf(Error);
    expect(this.failure).toHaveProperty('message', message);
    return this;
  }

  thenTheActionFailsWithTheListenerError(): this {
    expect(this.failure).toBe(this.originalListenerError);
    return this;
  }

  thenTheGameIsRefusedWith(errorType: ErrorType): this {
    expect(this.failure).toBeInstanceOf(errorType);
    return this;
  }

  thenTheEventsAre(types: readonly string[]): this {
    expect(this.events.map((event) => event.type)).toEqual(types);
    return this;
  }

  thenTheLastEventIs(type: string): this {
    expect(this.events.at(-1)?.type).toBe(type);
    return this;
  }

  thenTheMoveIsAnnouncedAs(
    type: 'MoveRejected' | 'MoveUndone' | 'MoveRedone',
    q: number,
    r: number,
    value: number,
    reason?: string,
  ): this {
    const move = { cell: cell(q, r), value };
    expect(this.events.at(-1)).toEqual(
      reason === undefined ? { type, move } : { type, move, reason },
    );
    return this;
  }

  thenTheGameIsOverWith(outcome: GameOutcome, score: number): this {
    expect(this.events.at(-1)).toEqual({ type: 'GameOver', outcome, score });
    return this;
  }

  thenNoEventIsEmitted(): this {
    expect(this.events).toHaveLength(this.eventsBeforeAction);
    return this;
  }

  thenTheEventsAfterTheActionAre(types: readonly string[]): this {
    expect(
      this.events.slice(this.eventsBeforeAction).map((event) => event.type),
    ).toEqual(types);
    return this;
  }

  thenTheListenerReceived(received: readonly Received[]): this {
    expect(this.received).toEqual(received);
    return this;
  }

  thenTheActionListenerReceived(received: readonly Received[]): this {
    expect(this.actionListenerReceived).toEqual(received);
    return this;
  }

  /** Each report carries the very error the listener threw, with its event. */
  thenTheListenerErrorsReportedAre(reported: readonly ReportedError[]): this {
    expect(this.reported).toEqual(reported);
    expect(this.reportedErrors).toHaveLength(this.thrownErrors.length);
    this.thrownErrors.forEach((thrown, i) =>
      expect(this.reportedErrors[i]).toBe(thrown),
    );
    return this;
  }

  thenTheListenerSawTheStatus(statuses: readonly GameStatus[]): this {
    expect(this.statusSeen).toEqual(statuses);
    return this;
  }

  thenTheOutcomesSeenAre(outcomes: readonly (GameOutcome | null)[]): this {
    expect(this.outcomesSeen).toEqual(outcomes);
    return this;
  }

  thenTheActionIsAccepted(): this {
    expect(this.actionAccepted).toBe(true);
    return this;
  }

  thenTheActionIsIgnored(): this {
    expect(this.actionAccepted).toBe(false);
    return this;
  }

  thenTheUndosAcceptedAre(count: number): this {
    expect(this.undosAccepted).toBe(count);
    return this;
  }

  thenUndoWasUnavailableBeforeTheGrant(): this {
    expect(this.undoAvailableBeforeGrant).toBe(false);
    return this;
  }

  thenUndoIsAvailable(available: boolean): this {
    expect(this.played().canUndo).toBe(available);
    return this;
  }

  thenRedoIsAvailable(available: boolean): this {
    expect(this.played().canRedo).toBe(available);
    return this;
  }

  thenEachVariantFollowedItsOwnRules(): this {
    const colours = this.colourGame;
    expect(colours?.board.cellAt(cell(0, 0))).toBe('red');
    expect(colours?.state).toEqual({ score: 1, moveCount: 1, last: 'red' });
    return this.thenTheScoreIs(5);
  }

  thenTheSecondGameScores(score: number): this {
    expect(this.secondGame?.state.score).toBe(score);
    return this;
  }

  // Helpers

  private start(): NumberGame {
    this.game = GameSessionMother.aNumberGame({
      ...this.data,
      listeners: [(event) => this.events.push(event)],
      onListenerError: this.reportListenerErrors
        ? (error, event) => this.report(error, event)
        : undefined,
    });
    return this.game;
  }

  /** Starts the game, subscribes the extra listeners and replays the earlier actions. */
  private ready(): NumberGame {
    if (this.game !== null) return this.game;
    const game = this.start();
    this.extraListeners.forEach((listener) => this.subscribe(game, listener));
    this.earlier.forEach((action) => this.replay(game, action));
    this.eventsBeforeAction = this.events.length;
    this.stateBeforeAction = game.state;
    return game;
  }

  private subscribe(game: NumberGame, listener: ExtraListener): void {
    game.subscribe((event) => {
      if (listener === 'throws-per-event') {
        const error = new Error(`bug on ${event.type}`);
        this.thrownErrors.push(error);
        throw error;
      }
      if (listener === 'throws-the-original-error') {
        throw this.originalListenerError;
      }
      if (listener === 'records') {
        this.received.push({ type: event.type, value: valueOf(event) });
      } else if (listener === 'records-the-status') {
        if (event.type === 'MoveApplied') this.statusSeen.push(game.status);
      } else if (listener === 'pauses-and-records-on-move-applied') {
        this.actionListenerReceived.push({
          type: event.type,
          value: valueOf(event),
        });
        if (event.type === 'MoveApplied') game.pause();
      } else if ('throwsOn' in listener) {
        if (event.type === listener.throwsOn) {
          const error = new Error(`bug on ${event.type}`);
          this.thrownErrors.push(error);
          throw error;
        }
      } else if (event.type === 'MoveApplied') {
        const [q, r] = listener.playsOn;
        game.applyMove({ cell: cell(q, r), value: listener.value });
      }
    });
  }

  private replay(game: NumberGame, action: EarlierAction): void {
    if (action.kind === 'place') {
      const [q, r] = action.at;
      game.applyMove({ cell: cell(q, r), value: action.value });
      if (action.finishResolution) game.resolutionDone();
    } else if (action.kind === 'undo') {
      game.undo();
    } else if (action.kind === 'redo') {
      game.redo();
    } else {
      game[action.kind]();
    }
  }

  private report(error: unknown, event: NumberEvent): void {
    this.reportedErrors.push(error);
    const message = error instanceof Error ? error.message : String(error);
    this.reported.push({ message, type: event.type, value: valueOf(event) });
  }

  private attempt(action: () => void): void {
    try {
      action();
    } catch (error) {
      this.failure = error;
    }
  }

  private played(): NumberGame {
    if (this.game === null) {
      throw new Error('GameSessionTestAPI: call a when… method first');
    }
    return this.game;
  }
}

/**
 * The payload a listener reads from each event, narrowed by its type: the
 * points of `MoveApplied`, the number of `NumberPlaced`, nothing otherwise.
 */
function valueOf(event: NumberEvent): number | null {
  if (event.type === 'MoveApplied') return event.points;
  if (event.type === 'NumberPlaced') return event.value;
  return null;
}

/**
 * The move result without its events, for checks about points and outcome;
 * the events have their own checks.
 */
export function withoutEvents(result: MoveResult | null): unknown {
  if (result?.kind !== 'applied') return result;
  const { kind, points, pendingOutcome } = result;
  return { kind, points, pendingOutcome };
}
