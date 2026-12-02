import { Either } from '../common/either';
import type { IAppActivity } from '../ports/app-activity';
import type { CommandService } from './use-case';

/** A game that can be paused: any session or presenter controls. */
export interface IPausableGame {
  pause(): void;
}

/** Stops watching the app for this game. */
export type StopWatching = () => void;

/**
 * Use case CU-06 (main flow, step 1; RN-07): while a game is on screen,
 * going to the background pauses it. Coming back does nothing, so the game
 * stays paused until the player resumes it (CU-06 A3). Pausing a game that
 * is already paused or finished is ignored by the session itself (A1).
 *
 * `execute` starts watching and returns how to stop, for when the game
 * leaves the screen.
 */
export class PauseOnBackgroundUseCase implements CommandService<
  IPausableGame,
  StopWatching
> {
  constructor(private readonly activity: IAppActivity) {}

  execute(game: IPausableGame): Either<Error, StopWatching> {
    return Either.right(
      this.activity.subscribe((activity) => {
        if (activity === 'background') game.pause();
      }),
    );
  }
}
