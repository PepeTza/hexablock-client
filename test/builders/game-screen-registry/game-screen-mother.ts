import type { GameScreen } from '@frameworks/ui/navigation/game-screen-registry';

/**
 * Object Mother (test data): a stand-in game screen. The registry never
 * renders it, so it draws nothing; each call gives a different one.
 */
export class GameScreenMother {
  static aGameScreen(): GameScreen {
    return GameScreenMother.build();
  }

  private static build(): GameScreen {
    return () => null;
  }
}
