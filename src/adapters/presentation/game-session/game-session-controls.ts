import type { Either } from '@application/common/either';
import type { FinishGameOutput } from '@application/use-cases/finish-game';
import type {
  IPausableSession,
  PauseGameInput,
  PauseGameOutput,
} from '@application/use-cases/pause-game';
import type { CommandService } from '@application/use-cases/use-case';
import {
  type ObservableSession,
  PAUSE_CHANGE_EVENTS,
} from '@domain/engine/game/play-clock';
import type { GameId } from '@domain/progress/player-progress';

/** What the pause menu needs from a running game session (D-22). */
export interface PausableSession extends ObservableSession, IPausableSession {}

/**
 * The pause menu's actions, the same for every variant (CU-06). Each game
 * presenter owns one (composition, not inheritance) and gives it the way to
 * end its game as a quit, so the menu needs no `if` per variant.
 *
 * Pausing and resuming run the PauseGame use case on the session, whose
 * states decide what is allowed (`PausedState`, D-22); if the command fails
 * unexpectedly (already logged) nothing changes. Quitting is allowed only from pause and
 * runs CU-07 with the reason `quit` (CU-06 A5): in Lines and Merge a better
 * score is saved as the record; in Fit and Sort nothing changes (CU-07 A1).
 */
export class GameSessionControls {
  constructor(
    private readonly session: PausableSession,
    private readonly gameId: GameId,
    private readonly pauseGame: CommandService<PauseGameInput, PauseGameOutput>,
    private readonly finishAsQuit: () => Promise<
      Either<Error, FinishGameOutput>
    >,
  ) {}

  get isPaused(): boolean {
    return this.session.status === 'paused';
  }

  /** Once the game is over there is nothing to pause (CU-06 A1). */
  get isFinished(): boolean {
    return this.session.status === 'finished';
  }

  pause(): void {
    this.pauseGame.execute({
      gameId: this.gameId,
      engine: this.session,
      action: 'pause',
    });
  }

  resume(): void {
    this.pauseGame.execute({
      gameId: this.gameId,
      engine: this.session,
      action: 'resume',
    });
  }

  /** Ends the game as quit (CU-07); `null`, and nothing happens, unless paused. */
  quit(): Promise<Either<Error, FinishGameOutput>> | null {
    return this.isPaused ? this.finishAsQuit() : null;
  }

  /**
   * Observer: `listener` runs when the game pauses (by the player or by
   * going to the background), resumes or ends; returns how to stop.
   */
  onPauseChange(listener: () => void): () => void {
    return this.session.subscribe((event) => {
      if (PAUSE_CHANGE_EVENTS.has(event.type)) listener();
    });
  }
}
