import type { GameResultInput } from '@adapters/presentation/game-result/game-result-view-model';
import { createContext, useContext } from 'react';

export const GameResultOverlayContext = createContext<
  (result: GameResultInput, onRetrySave?: () => void) => void
>(() => undefined);

export function useGameResultOverlay() {
  return useContext(GameResultOverlayContext);
}
