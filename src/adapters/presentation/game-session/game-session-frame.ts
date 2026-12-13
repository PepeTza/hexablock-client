import type { Either } from '@application/common/either';
import type { AudioEffectCue } from '@application/ports/audio-player';
import type {
  FinishGameCommand,
  FinishGameOutput,
} from '@application/use-cases/finish-game';
import type {
  PauseGameInput,
  PauseGameOutput,
} from '@application/use-cases/pause-game';
import type {
  AsyncCommandService,
  CommandService,
} from '@application/use-cases/use-case';
import { PlayClock } from '@domain/engine/game/play-clock';
import type { IClock } from '@domain/engine/time/clock';
import type { GameId } from '@domain/progress/player-progress';
import type { FinishedGameSummary } from '@domain/progress/progress-model';

import { FinishGameOnce, unsavedFinishOutput } from './finish-game-once';
import { finishSound } from './game-sounds';
import {
  GameSessionControls,
  type PausableSession,
} from './game-session-controls';

/**
 * How a variant summarizes its game for CU-07, from its own domain: the
 * frame only adds the time played.
 */
export interface GameSummaries {
  /** The game that ended on its own, or `null` if it is not over. */
  ended(durationMs: number): FinishedGameSummary | null;
  /** The game the player quit from pause (CU-06 A5). */
  quit(durationMs: number): FinishedGameSummary;
}

/**
 * Receives the result of a game that ended on its own (CU-07) and the sound
 * the screen plays when it shows it (RF-18), or `null` for none.
 */
export type FinishedListener = (
  result: FinishGameOutput,
  sound: AudioEffectCue | null,
) => void;

/**
 * What every game presenter shares (CU-06, CU-07), in one place: the play
 * clock, the pause menu's controls and finishing the game once.
 *
 * Observer: it listens to the engine's `GameOver`, which the session emits
 * when the screen has shown the last move (RN-06), either right after that
 * move or on resuming from a pause in mid-animation. Then it finishes the
 * game once and tells the screen the result through `onFinished`, so no
 * screen asks after every move whether the game is over. When saving fails,
 * the screen still gets the played result marked `saveFailed`, and
 * `retryFinish` saves it again.
 */
export class GameSessionFrame {
  /** Pause, resume and quit (CU-06). */
  readonly controls: GameSessionControls;
  private readonly playClock: PlayClock;
  private readonly finishOnce: FinishGameOnce;
  private readonly listeners = new Set<FinishedListener>();
  private result: FinishGameOutput | null = null;

  constructor(
    session: PausableSession,
    gameId: GameId,
    finishGame: AsyncCommandService<FinishGameCommand, FinishGameOutput>,
    pauseGame: CommandService<PauseGameInput, PauseGameOutput>,
    clock: IClock,
    private readonly summaries: GameSummaries,
  ) {
    // The clock subscribes first, so it has stopped when `GameOver` arrives.
    this.playClock = new PlayClock(session, clock);
    this.finishOnce = new FinishGameOnce(finishGame);
    this.controls = new GameSessionControls(session, gameId, pauseGame, () =>
      this.finishOnce.execute(summaries.quit(this.playClock.elapsedMs)),
    );
    session.subscribe((event) => {
      if (event.type === 'GameOver') this.finishEnded();
    });
  }

  /** Time played, without the time paused (RN-07). */
  get elapsedMs(): number {
    return this.playClock.elapsedMs;
  }

  /**
   * Observer: `listener` gets the result once the game has ended and been
   * saved (or failed to save); at once if that already happened. Returns how
   * to stop listening.
   */
  onFinished(listener: FinishedListener): () => void {
    this.listeners.add(listener);
    if (this.result !== null) listener(this.result, null);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Saves the ended game again, after the result screen's retry. */
  retryFinish(): void {
    this.finishEnded();
  }

  private finishEnded(): void {
    const summary = this.summaries.ended(this.playClock.elapsedMs);
    if (summary === null) return;
    const unsaved = () => unsavedFinishOutput(summary);
    void this.finishOnce
      .execute(summary)
      .then((outcome: Either<Error, FinishGameOutput>) =>
        outcome.fold(unsaved, (output) => output),
      )
      .catch(unsaved)
      .then((result) => this.deliver(result));
  }

  private deliver(result: FinishGameOutput): void {
    // The sound plays once, with the first result; a retry only saves.
    const sound = this.result === null ? finishSound(result.reason) : null;
    this.result = result;
    this.listeners.forEach((listener) => listener(result, sound));
  }
}
