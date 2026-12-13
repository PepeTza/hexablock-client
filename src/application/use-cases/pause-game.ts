import type { GameStatus } from '@domain/engine/game/session-states';
import type { GameId } from '@domain/progress/player-progress';

import { Either } from '../common/either';
import type { IPausableGame } from './pause-on-background';
import type { CommandService } from './use-case';

/** A session the player can pause and resume from the pause menu. */
export interface IPausableSession extends IPausableGame {
  readonly status: GameStatus;
  resume(): void;
}

/** What the player asked of the pause menu. */
export type PauseAction = 'pause' | 'resume';

/** Command handed by the UI when the player pauses or resumes (CU-06). */
export interface PauseGameInput {
  readonly gameId: GameId;
  readonly engine: IPausableSession;
  readonly action: PauseAction;
}

/** Result returned to the UI after a pause or resume (CU-06): the session's status. */
export interface PauseGameOutput {
  readonly status: GameStatus;
}

/**
 * Generic use case CU-06 (Pause game): delegates a pause or resume request
 * to the active session. The session's states decide what is allowed, so a
 * request that does not apply (a finished game, A1) is ignored and the
 * output tells the status the game has afterwards.
 */
export class PauseGameUseCase implements CommandService<
  PauseGameInput,
  PauseGameOutput
> {
  execute({ engine, action }: PauseGameInput): Either<Error, PauseGameOutput> {
    if (action === 'pause') engine.pause();
    else engine.resume();
    return Either.right({ status: engine.status });
  }
}
