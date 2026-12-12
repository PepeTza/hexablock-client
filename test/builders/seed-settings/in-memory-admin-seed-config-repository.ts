import { Either } from '@application/common/either';
import {
  SeedSettingsError,
  type IAdminSeedConfigRepository,
  type SeedSettingsEntry,
  type SeedTarget,
} from '@application/ports/admin-seed-config-repository';
import type { SeedConfig } from '@domain/content/seed-config';
import type { GameId } from '@domain/progress/player-progress';

/** A seed configuration the server saved, with what it applies to. */
export interface SavedSeedConfig {
  readonly target: SeedTarget;
  readonly config: SeedConfig;
}

/**
 * Fake of the admin seed API: the published configurations of each game,
 * kept in memory. It keeps what it saved and the games it was asked for, and
 * can deny saving.
 */
export class InMemoryAdminSeedConfigRepository implements IAdminSeedConfigRepository {
  private readonly published = new Map<GameId, readonly SeedSettingsEntry[]>();
  private readonly saves: SavedSeedConfig[] = [];
  private readonly asked: GameId[] = [];
  private denial: SeedSettingsError['code'] | null = null;

  holding(gameId: GameId, entries: readonly SeedSettingsEntry[]): void {
    this.published.set(gameId, entries);
  }

  denySavingWith(code: SeedSettingsError['code']): void {
    this.denial = code;
  }

  read(
    gameId: GameId,
  ): Promise<Either<SeedSettingsError, readonly SeedSettingsEntry[]>> {
    this.asked.push(gameId);
    return Promise.resolve(Either.right(this.published.get(gameId) ?? []));
  }

  save(
    target: SeedTarget,
    config: SeedConfig,
  ): Promise<Either<SeedSettingsError, void>> {
    if (this.denial !== null) {
      return Promise.resolve(
        Either.left(new SeedSettingsError(this.denial, 'Denied')),
      );
    }
    this.saves.push({ target, config });
    return Promise.resolve(Either.right(undefined));
  }

  saved(): readonly SavedSeedConfig[] {
    return [...this.saves];
  }

  gamesAskedFor(): readonly GameId[] {
    return [...this.asked];
  }
}
