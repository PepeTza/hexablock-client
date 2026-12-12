import type { SeedConfig } from '@domain/content/seed-config';
import type { GameId } from '@domain/progress/player-progress';

import type { ISeedConfigRepository } from '@application/ports/seed-config-repository';

/** Fake: the seed settings of each variant and level, kept in memory. */
export class InMemorySeedConfigRepository implements ISeedConfigRepository {
  private readonly configs = new Map<string, SeedConfig>();

  set(config: SeedConfig, gameId: GameId, levelId?: string): void {
    this.configs.set(this.keyOf(gameId, levelId), config);
  }

  findSeedConfig(gameId: GameId, levelId?: string): Promise<SeedConfig | null> {
    return Promise.resolve(
      this.configs.get(this.keyOf(gameId, levelId)) ?? null,
    );
  }

  private keyOf(gameId: GameId, levelId: string | undefined): string {
    return levelId === undefined ? gameId : `${gameId}:${levelId}`;
  }
}
