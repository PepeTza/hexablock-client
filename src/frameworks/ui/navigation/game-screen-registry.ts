import type { ComponentType } from 'react';

import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { GameId } from '@domain/progress/player-progress';

import type { RootStackParamList } from './routes';

/** What the `Variant` route hands to a variant's game screen. */
export type GameScreenProps = NativeStackScreenProps<
  RootStackParamList,
  'Variant'
>;

/**
 * A variant's game screen, already bound to its own presenter by the
 * factory it exports (`linesGameScreen(...)`, `fitGameScreen(...)`...), so
 * the typed move never leaves the closure (no casts, EXTENSIBILITY §2).
 */
export type GameScreen = ComponentType<GameScreenProps>;

/**
 * Registry of game screens keyed by `GameId` (RNF-01, OCP), the presentation
 * twin of `VariantFactoryRegistry`: the composition root registers each
 * variant's screen next to its domain factory, and the `Variant` route asks
 * for the screen of its `gameId` instead of branching on it. A fifth variant
 * is one more `register` call, never a new `if` in a screen.
 */
export class GameScreenRegistry {
  private readonly screens = new Map<GameId, GameScreen>();

  /** Fails on a repeated id, like `VariantFactoryRegistry`: one screen per variant. */
  register(gameId: GameId, screen: GameScreen): void {
    if (this.screens.has(gameId)) {
      throw new RangeError(`Game screen already registered for ${gameId}`);
    }
    this.screens.set(gameId, screen);
  }

  /** The variant's screen, or `undefined` when it has none ("coming soon"). */
  screenFor(gameId: GameId): GameScreen | undefined {
    return this.screens.get(gameId);
  }
}
