import type { Either } from '@application/common/either';
import type { FinishGameOutput } from '@application/use-cases/finish-game';
import type { EventListener } from '@domain/engine/events/domain-event';
import type { GameStatus } from '@domain/engine/game/session-states';

/** What the pause menu needs from a running game session (D-22). */
export interface PausableSession {
  readonly status: GameStatus;
  pause(): void;
  resume(): void;
  subscribe(listener: EventListener): () => void;
}

/** Events after which the pause menu may have to appear or go away. */
const PAUSE_EVENTS: ReadonlySet<string> = new Set([
  'GamePaused',
  'GameResumed',
  'GameOver',
]);

/**
 * The pause menu's actions, the same for every variant (CU-06). Each game
 * presenter owns one (composition, not inheritance) and gives it the way to
 * end its game as a quit, so the menu needs no `if` per variant.
 *
 * Pausing and resuming go to the session, whose states decide what is
 * allowed (`PausedState`, D-22). Quitting is allowed only from pause and
 * runs CU-07 with the reason `quit` (CU-06 A5): in Lines and Merge a better
 * score is saved as the record; in Fit and Sort nothing changes (CU-07 A1).
 */
export class GameSessionControls {
  constructor(
    private readonly session: PausableSession,
    private readonly finishAsQuit: () => Promise<
      Either<Error, FinishGameOutput>
    >,
  ) {}

  get isPaused(): boolean {
    return this.session.status === 'paused';
  }

  pause(): void {
    this.session.pause();
  }

  resume(): void {
    this.session.resume();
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
      if (PAUSE_EVENTS.has(event.type)) listener();
    });
  }
}
