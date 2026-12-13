import type { Either } from '@application/common/either';
import type { FinishGameOutput } from '@application/use-cases/finish-game';
import type { GameResultInput } from '@adapters/presentation/game-result/game-result-view-model';
import { createContext, useContext } from 'react';

export interface FinishableGame {
  finishIfOver(): Promise<Either<Error, FinishGameOutput>> | null;
  unsavedResult(): FinishGameOutput | null;
}

/**
 * Runs `finishIfOver` and delivers the `FinishGameOutput` to `onResult`.
 * When the command returns `Left` or rejects, still supplies the played
 * `unsavedResult` so the result overlay opens with a retry option.
 */
export function resolveFinishOutcome(
  game: FinishableGame,
  onResult: (result: FinishGameOutput) => void,
  onMissingFallback: () => void,
): void {
  const pending = game.finishIfOver();
  if (pending === null) return;
  const fallback = () => {
    const unsaved = game.unsavedResult();
    if (unsaved !== null) {
      onResult(unsaved);
    } else {
      onMissingFallback();
    }
  };
  void pending
    .then((outcome) => outcome.fold(fallback, onResult))
    .catch(fallback);
}

export const GameResultOverlayContext = createContext<
  (result: GameResultInput, onRetrySave?: () => void) => void
>(() => undefined);

export function useGameResultOverlay() {
  return useContext(GameResultOverlayContext);
}
