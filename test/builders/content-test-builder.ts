import type {
  ILevelCatalogApi,
  LevelDownload,
} from '@application/ports/level-catalog-api';
import type { ILevelStore } from '@application/ports/level-store';
import type {
  ISeedConfigApi,
  SeedConfigDownload,
} from '@application/ports/seed-config-api';
import { LevelBuilder } from '@domain/content/level-builder';
import type { LevelDefinition } from '@domain/content/level-definition';
import type {
  ILevelValidator,
  LevelValidationResult,
} from '@domain/content/level-validator';
import type { GameId } from '@domain/progress/player-progress';

/**
 * Object Mother and fakes of the content refresh still read by the adapters
 * and composition-root tests. The use case tests use `content-refresh/`;
 * the adapters and frameworks migration removes this file (#281).
 */

/** A published Hexa Sort level as the server sends it (`api-contracts.md` §6). */
export function aLevelData(
  order: number,
  overrides: Readonly<Record<string, unknown>> = {},
): Record<string, unknown> {
  return {
    id: `sort-${order}`,
    gameId: 'hexa-sort',
    order,
    schemaVersion: 1,
    publishedAt: '2026-11-30T10:00:00Z',
    spec: { radius: 2, goals: order },
    ...overrides,
  };
}

/** The same level, already built, as the phone stores it. */
export function aStoredLevel(order: number): LevelDefinition {
  return LevelBuilder.fromData(aLevelData(order));
}

/** Answers with the levels after `after` of its published list, or offline. */
export class FakeLevelCatalogApi implements ILevelCatalogApi {
  readonly requests: { gameId: GameId; after: number }[] = [];
  online = true;

  constructor(private readonly published: readonly unknown[] = []) {}

  fetchAfter(gameId: GameId, after: number): Promise<LevelDownload> {
    this.requests.push({ gameId, after });
    if (!this.online) return Promise.resolve({ status: 'unavailable' });
    return Promise.resolve({
      status: 'ok',
      levels: this.published.filter(
        (level) => orderOf(level) === null || (orderOf(level) ?? 0) > after,
      ),
    });
  }
}

function orderOf(level: unknown): number | null {
  if (typeof level !== 'object' || level === null || !('order' in level))
    return null;
  return typeof level.order === 'number' ? level.order : null;
}

export class FakeLevelStore implements ILevelStore {
  levels: LevelDefinition[];

  constructor(initial: readonly LevelDefinition[] = []) {
    this.levels = [...initial];
  }

  findByGame(gameId: GameId): Promise<readonly LevelDefinition[]> {
    return Promise.resolve(
      this.levels.filter((level) => level.gameId === gameId),
    );
  }

  append(levels: readonly LevelDefinition[]): Promise<void> {
    this.levels.push(...levels);
    return Promise.resolve();
  }
}

export class FakeSeedConfigApi implements ISeedConfigApi {
  constructor(private readonly answer: SeedConfigDownload) {}

  fetch(): Promise<SeedConfigDownload> {
    return Promise.resolve(this.answer);
  }
}

/** Rejects the levels whose id is listed, accepts the rest. */
export class FakeLevelValidator implements ILevelValidator {
  constructor(private readonly rejectedIds: readonly string[] = []) {}

  readonly validate = (level: LevelDefinition): LevelValidationResult =>
    this.rejectedIds.includes(level.id)
      ? {
          valid: false,
          errors: [{ field: 'spec', message: 'cannot be won' }],
        }
      : { valid: true };
}
