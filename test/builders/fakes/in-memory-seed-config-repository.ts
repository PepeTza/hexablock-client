import type { SeedConfig } from '@domain/content/seed-config';
import type { GameId } from '@domain/progress/player-progress';

import type { ISeedConfigRepository } from '@application/ports/seed-config-repository';

/** Fake: the seed settings of each variant and level, kept in memory. */
export class InMemorySeedConfigRepository implements ISeedConfigRepository {
  private readonly configs = new Map<string, SeedConfig>();
  private readError: Error | null = null;

  set(config: SeedConfig, gameId: GameId, levelId?: string): void {
    this.configs.set(this.keyOf(gameId, levelId), config);
  }

  /** Every later read fails, as a broken database does. */
  failReadingWith(error: Error): void {
    this.readError = error;
  }

  findSeedConfig(gameId: GameId, levelId?: string): Promise<SeedConfig | null> {
    if (this.readError !== null) return Promise.reject(this.readError);
    return Promise.resolve(
      this.configs.get(this.keyOf(gameId, levelId)) ?? null,
    );
  }

  private keyOf(gameId: GameId, levelId: string | undefined): string {
    return levelId === undefined ? gameId : `${gameId}:${levelId}`;
  }
}
