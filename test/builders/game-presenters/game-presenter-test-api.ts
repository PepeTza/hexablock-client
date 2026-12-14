import type { DomainEvent } from '@domain/engine/events/domain-event';
import type { AudioEffectCue } from '@application/ports/audio-player';
import type { Either } from '@application/common/either';
import { UnexpectedError } from '@application/common/unexpected-error';
import type {
  ApplyMoveInput,
  ApplyMoveOutput,
} from '@application/use-cases/apply-move';
import { ApplyMoveUseCase } from '@application/use-cases/apply-move';
import {
  type PauseGameInput,
  type PauseGameOutput,
  PauseGameUseCase,
} from '@application/use-cases/pause-game';
import type { FinishGameOutput } from '@application/use-cases/finish-game';
import type {
  RedoMoveInput,
  RedoMoveOutput,
} from '@application/use-cases/redo-move';
import { RedoMoveUseCase } from '@application/use-cases/redo-move';
import type {
  UndoMoveInput,
  UndoMoveOutput,
} from '@application/use-cases/undo-move';
import { UndoMoveUseCase } from '@application/use-cases/undo-move';
import type { CommandService } from '@application/use-cases/use-case';
import type { GameState } from '@domain/engine/game/game-state';
import type { GameSessionControls } from '@adapters/presentation/game-session/game-session-controls';
import type { MoveRejectionReason } from '@domain/engine/game/session-states';
import type { FinishedGameSummary } from '@domain/progress/progress-model';
import type { Language } from '@domain/settings/language';
import { LanguageTexts } from '@adapters/presentation/i18n/text-source';

import { FakeClock } from '../fakes/fake-clock';
import { RecordingFinishGame } from '../fakes/recording-finish-game';
import { ScriptedCommandService } from '../fakes/scripted-command-service';

function unexpected(): UnexpectedError {
  return new UnexpectedError(new Error('the move command broke'));
}

type Finishing = Promise<Either<Error, FinishGameOutput>> | null;

/** What every game presenter offers to end its game (CU-06, CU-07). */
export interface FinishingPresenter {
  readonly controls: GameSessionControls;
  /** Observer: the result once the game ended on its own. */
  onFinished(
    listener: (result: FinishGameOutput, sound: AudioEffectCue | null) => void,
  ): () => void;
  retryFinish(): void;
  /** The screen finished showing the last move's resolution (RN-06). */
  resolutionDone(): void;
}

/** Lets every pending promise settle, as the screen would see it later. */
function settled(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

/** A presenter that also turns a rejected move into text (RNF-09). */
export interface TranslatingPresenter<
  TReason extends string,
> extends FinishingPresenter {
  rejectionMessage(reason: Refusal<TReason>): string;
}

/** Why a move did not happen: a rejection, or an unexpected failure. */
export type Refusal<TReason extends string> =
  MoveRejectionReason<TReason> | 'unexpected';

/**
 * Testing API base of the game presenters: what they share. The subclass's
 * `given` records the game; the first `when` starts it through `start`
 * (from the variant's Object Mother, with a `FakeClock` and a
 * `RecordingFinishGame` fake) and every `when` after it plays on the same
 * presenter; `then` reads the presenter, which must have started.
 */
export abstract class GamePresenterTestAPI<
  TPresenter extends FinishingPresenter,
> {
  protected readonly clock = new FakeClock();
  protected readonly finishGame = new RecordingFinishGame();
  private paused = false;
  private failFirstFinish = false;
  private movesFail = false;
  private current: TPresenter | undefined;
  /** What the quit from the pause menu answered. */
  private readonly quits: Finishing[] = [];
  /** What the screen was told, in order, through `onFinished`. */
  private readonly results: FinishGameOutput[] = [];
  /** The sound that came with each result. */
  private readonly endSounds: (AudioEffectCue | null)[] = [];

  // GIVEN
  givenTheGameIsPaused(): this {
    this.paused = true;
    return this;
  }

  givenTheFirstFinishFails(): this {
    this.failFirstFinish = true;
    return this;
  }

  /** Every move command (apply, undo, redo) fails unexpectedly (CU-02, A5). */
  givenTheMoveCommandsFailUnexpectedly(): this {
    this.movesFail = true;
    return this;
  }

  // WHEN
  /** Starts the game, so the `then` can read what it shows first. */
  whenTheGameStarts(): this {
    return this.played(() => undefined);
  }

  /** Time passes on a started game. */
  whenTimePasses(ms: number): this {
    return this.played(() => this.clock.advance(ms));
  }

  /** The screen finished showing the last move's resolution (RN-06). */
  whenTheResolutionIsShown(): this {
    return this.played((presenter) => presenter.resolutionDone());
  }

  whenThePlayerPauses(): this {
    return this.played((presenter) => presenter.controls.pause());
  }

  whenThePlayerResumes(): this {
    return this.played((presenter) => presenter.controls.resume());
  }

  /** The result screen asks to save the ended game again. */
  async whenRetryingFinish(): Promise<this> {
    await settled();
    this.presenter().retryFinish();
    await settled();
    return this;
  }

  whenThePlayerQuitsFromPause(): this {
    return this.played((presenter) => {
      presenter.controls.pause();
      this.quits.push(presenter.controls.quit());
    });
  }

  // THEN
  /** The screen was told the game ended exactly once, and saved. */
  async thenTheScreenWasToldTheResultOnce(): Promise<this> {
    this.presenter();
    await settled();
    expect(this.results).toHaveLength(1);
    expect(this.results[0]?.saveFailed).toBe(false);
    return this;
  }

  /** The sound that came with each result the screen was told, in order. */
  async thenTheEndSounded(...sounds: (AudioEffectCue | null)[]): Promise<this> {
    this.presenter();
    await settled();
    expect(this.endSounds).toEqual(sounds);
    return this;
  }

  /** The screen was never told that the game ended. */
  async thenTheScreenWasNotToldTheGameEnded(): Promise<this> {
    this.presenter();
    await settled();
    expect(this.results).toEqual([]);
    return this;
  }

  /** Quitting from the pause menu answered with success (CU-07). */
  async thenTheQuitSucceeded(): Promise<this> {
    const quitting = this.quits.filter((quit) => quit !== null);
    expect(quitting.length).toBeGreaterThan(0);
    const outcomes = await Promise.all(quitting);
    outcomes.forEach((outcome) => expect(outcome.isRight()).toBe(true));
    return this;
  }

  /** The game was finished exactly once, with this summary. */
  thenTheGameFinishedOnceAs(summary: Partial<FinishedGameSummary>): this {
    this.presenter();
    expect(this.finishGame.finished).toEqual([
      expect.objectContaining(summary),
    ]);
    return this;
  }

  thenNothingFinished(): this {
    this.presenter();
    expect(this.finishGame.finished).toEqual([]);
    return this;
  }

  /** The first result the screen got is the played game, marked unsaved. */
  async thenTheScreenFirstGotTheUnsavedResult(
    expected: Partial<FinishGameOutput>,
  ): Promise<this> {
    await settled();
    expect(this.results[0]).toEqual(
      expect.objectContaining({
        ...expected,
        isNewRecord: false,
        stars: null,
        nextLevelId: null,
        unlockedLevelId: null,
        saveFailed: true,
      }),
    );
    return this;
  }

  /** The game was saved on attempt `count`, and the screen got that result. */
  thenTheRetrySucceededAfterAttempts(count: number): this {
    expect(this.finishGame.finished).toHaveLength(count);
    expect(this.results.at(-1)?.saveFailed).toBe(false);
    return this;
  }

  /** The apply command the presenter gets: the real use case, or one that fails. */
  protected applyMove<
    TMove,
    TState extends GameState,
    TReason extends string,
    TEvent extends DomainEvent,
  >(): CommandService<
    ApplyMoveInput<TMove, TState, TReason, TEvent>,
    ApplyMoveOutput<TState, TReason, TEvent>
  > {
    return this.movesFail
      ? new ScriptedCommandService({ kind: 'fails', error: unexpected() })
      : new ApplyMoveUseCase<TMove, TState, TReason, TEvent>();
  }

  protected undoMove<TState extends GameState>(): CommandService<
    UndoMoveInput<TState>,
    UndoMoveOutput<TState>
  > {
    return this.movesFail
      ? new ScriptedCommandService({ kind: 'fails', error: unexpected() })
      : new UndoMoveUseCase<TState>();
  }

  protected redoMove<TState extends GameState>(): CommandService<
    RedoMoveInput<TState>,
    RedoMoveOutput<TState>
  > {
    return this.movesFail
      ? new ScriptedCommandService({ kind: 'fails', error: unexpected() })
      : new RedoMoveUseCase<TState>();
  }

  /** The pause command the presenter gets: the real use case. */
  protected pauseGame(): CommandService<PauseGameInput, PauseGameOutput> {
    return new PauseGameUseCase();
  }

  /** Builds the game and its presenter from what the `given` recorded. */
  protected abstract start(): TPresenter;

  /** Runs `act` on the presenter, starting the game the first time. */
  protected played(act: (presenter: TPresenter) => unknown): this {
    if (this.current === undefined) {
      if (this.failFirstFinish) {
        this.finishGame.failNextWithLeft(new Error('finish failed'));
      }
      this.current = this.start();
      this.current.onFinished((result, sound) => {
        this.results.push(result);
        this.endSounds.push(sound);
      });
      if (this.paused) this.current.controls.pause();
    }
    act(this.current);
    return this;
  }

  /** The presenter a `when` started; a `then` without a `when` fails. */
  protected presenter(): TPresenter {
    expect(this.current).toBeDefined();
    if (this.current === undefined) throw new Error('No game was started');
    return this.current;
  }
}

/**
 * Testing API base of the presenters that explain a rejected move (Fit and
 * Sort): the subclass records the last rejection; `when` can switch the
 * texts to Spanish or translate a reason; `then` checks both languages.
 */
export abstract class TranslatingPresenterTestAPI<
  TReason extends string,
  TPresenter extends TranslatingPresenter<TReason>,
> extends GamePresenterTestAPI<TPresenter> {
  protected readonly texts = new LanguageTexts('en');
  private rejection: Refusal<TReason> | null | undefined;
  private readonly messages = new Map<Language, string>();

  // WHEN
  /** Reads the last rejection in English, then in Spanish. */
  whenTheRejectionIsReadInBothLanguages(): this {
    return this.played((presenter) => {
      if (this.rejection === undefined || this.rejection === null) return;
      this.readInBothLanguages(presenter, this.rejection);
    });
  }

  /** Translates a reason the session can give, in both languages. */
  whenTheReasonIsTranslated(reason: Refusal<TReason>): this {
    return this.played((presenter) =>
      this.readInBothLanguages(presenter, reason),
    );
  }

  // THEN
  thenTheMoveIsRefusedWith(reason: Refusal<TReason>): this {
    expect(this.rejection).toBe(reason);
    return this;
  }

  /** The last move was accepted. */
  thenTheMoveIsAccepted(): this {
    expect(this.rejection).toBeNull();
    return this;
  }

  /** The text in each language; Spanish is a translation, not a copy. */
  thenItReads(english: string, spanish: string): this {
    expect(this.messages.get('en')).toBe(english);
    expect(this.messages.get('es')).toBe(spanish);
    expect(spanish).not.toBe(english);
    return this;
  }

  /** The subclass records each move's result: a reason, or `null`. */
  protected rejected(reason: Refusal<TReason> | null): void {
    this.rejection = reason;
  }

  private readInBothLanguages(
    presenter: TPresenter,
    reason: Refusal<TReason>,
  ): void {
    this.texts.use('en');
    this.messages.set('en', presenter.rejectionMessage(reason));
    this.texts.use('es');
    this.messages.set('es', presenter.rejectionMessage(reason));
  }
}
