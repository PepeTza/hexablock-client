import type { SeedSettingsEntry } from '@application/ports/admin-seed-config-repository';
import type {
  ILevelCatalogApi,
  LevelDownload,
} from '@application/ports/level-catalog-api';
import type {
  ISeedConfigApi,
  SeedConfigDownload,
} from '@application/ports/seed-config-api';
import type { ISeedConfigStore } from '@application/ports/seed-config-store';
import type { LevelDefinition } from '@domain/content/level-definition';
import type {
  ILevelValidator,
  LevelValidationResult,
} from '@domain/content/level-validator';
import type { GameId } from '@domain/progress/player-progress';

/** Where a level list was asked for: the variant and the last order stored. */
export interface LevelRequest {
  readonly gameId: GameId;
  readonly after: number;
}

/**
 * Fake of the public level list: answers with its published levels after the
 * order asked for, or as unreachable, and keeps every request it received.
 */
export class ScriptedLevelCatalogApi implements ILevelCatalogApi {
  private readonly received: LevelRequest[] = [];

  constructor(
    private readonly published: readonly Record<string, unknown>[],
    private readonly reachable: boolean,
  ) {}

  fetchAfter(gameId: GameId, after: number): Promise<LevelDownload> {
    this.received.push({ gameId, after });
    if (!this.reachable) return Promise.resolve({ status: 'unavailable' });
    return Promise.resolve({
      status: 'ok',
      levels: this.published.filter(
        (level) => typeof level.order !== 'number' || level.order > after,
      ),
    });
  }

  requests(): readonly LevelRequest[] {
    return [...this.received];
  }
}

/** Fake of the public seed configuration: the same entries for every variant. */
export class ScriptedSeedConfigApi implements ISeedConfigApi {
  constructor(
    private readonly entries: readonly SeedSettingsEntry[],
    private readonly reachable: boolean,
  ) {}

  fetch(): Promise<SeedConfigDownload> {
    return Promise.resolve(
      this.reachable
        ? { status: 'ok', entries: this.entries }
        : { status: 'unavailable' },
    );
  }
}

/**
 * Fake: the seed configuration stored on the phone. As the SQLite store,
 * nothing stored and an empty list are the same content.
 */
export class InMemorySeedConfigStore implements ISeedConfigStore {
  private readonly byGame = new Map<GameId, readonly SeedSettingsEntry[]>();

  /** A configuration that was already stored before the test. */
  holding(gameId: GameId, entries: readonly SeedSettingsEntry[]): void {
    this.byGame.set(gameId, entries);
  }

  replace(
    gameId: GameId,
    entries: readonly SeedSettingsEntry[],
  ): Promise<boolean> {
    const before = JSON.stringify(this.byGame.get(gameId) ?? []);
    this.byGame.set(gameId, entries);
    return Promise.resolve(before !== JSON.stringify(entries));
  }

  entriesOf(gameId: GameId): readonly SeedSettingsEntry[] | undefined {
    return this.byGame.get(gameId);
  }

  gameIds(): readonly GameId[] {
    return [...this.byGame.keys()];
  }
}

/** Fake validator: refuses the levels whose id is listed, accepts the rest. */
export class ListValidator implements ILevelValidator {
  constructor(private readonly refusedIds: readonly string[]) {}

  readonly validate = (level: LevelDefinition): LevelValidationResult =>
    this.refusedIds.includes(level.id)
      ? { valid: false, errors: [{ field: 'spec', message: 'cannot be won' }] }
      : { valid: true };
}
