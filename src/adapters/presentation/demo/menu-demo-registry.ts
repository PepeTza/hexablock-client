import type { GameId } from '@domain/progress/player-progress';

import type { IDemoPlayer } from './demo-replay';

/** Starts a fresh demo each time a card is centred. */
export type DemoFactory = () => IDemoPlayer;

/**
 * Registry of the main menu demos keyed by `GameId` (#118, OCP): the
 * composition root registers each variant's demo with its factory and its
 * screen, and the carousel asks for the demo of the centred card instead of
 * branching on it. A variant without a demo keeps the placeholder.
 */
export class MenuDemoRegistry {
  private readonly demos = new Map<GameId, DemoFactory>();

  /** Fails on a repeated id: one demo per variant. */
  register(gameId: GameId, demo: DemoFactory): void {
    if (this.demos.has(gameId)) {
      throw new RangeError(`Menu demo already registered for ${gameId}`);
    }
    this.demos.set(gameId, demo);
  }

  /** The variant's demo, or `undefined` when it has none. */
  demoFor(gameId: GameId): DemoFactory | undefined {
    return this.demos.get(gameId);
  }
}
