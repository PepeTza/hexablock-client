import type { SeedSettingsEntry } from '@application/ports/admin-seed-config-repository';
import type {
  ILevelCatalogApi,
  LevelDownload,
} from '@application/ports/level-catalog-api';
import type { ILevelStore } from '@application/ports/level-store';
import type {
  ISeedConfigApi,
  SeedConfigDownload,
} from '@application/ports/seed-config-api';
import type { ISeedConfigStore } from '@application/ports/seed-config-store';
import type { DomainEvent } from '@domain/engine/events/domain-event';
import type { IEventBus } from '@application/ports/event-bus';
import {
  RefreshContentUseCase,
  type RefreshableVariant,
} from '@application/use-cases/refresh-content';
import { LevelBuilder } from '@domain/content/level-builder';
import type { LevelDefinition } from '@domain/content/level-definition';
import type {
  ILevelValidator,
  LevelValidationResult,
} from '@domain/content/level-validator';
import type { GameId } from '@domain/progress/player-progress';

import { FakeLogger } from './use-case-test-builder';

/** Object Mother / Test Doubles for the content refresh (CU-15). */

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

export class FakeSeedConfigStore implements ISeedConfigStore {
  readonly stored = new Map<GameId, readonly SeedSettingsEntry[]>();

  replace(
    gameId: GameId,
    entries: readonly SeedSettingsEntry[],
  ): Promise<boolean> {
    const changed =
      JSON.stringify(this.stored.get(gameId)) !== JSON.stringify(entries);
    this.stored.set(gameId, entries);
    return Promise.resolve(changed);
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

class RecordingEventBus implements IEventBus {
  readonly published: DomainEvent[] = [];

  publish(event: DomainEvent): void {
    this.published.push(event);
  }
}

const SORT: RefreshableVariant = {
  gameId: 'hexa-sort',
  usesLevels: true,
  usesSeed: true,
};

/**
 * Builder: a phone about to refresh its content. By default it knows only
 * Hexa Sort, has no levels and no network answers configured.
 */
export class ContentRefreshBuilder {
  private variants: readonly RefreshableVariant[] = [SORT];
  private stored: LevelDefinition[] = [];
  private published: unknown[] = [];
  private online = true;
  private rejectedIds: string[] = [];
  private withValidator = true;
  private seedAnswer: SeedConfigDownload = { status: 'ok', entries: [] };

  forVariants(...variants: RefreshableVariant[]): this {
    this.variants = variants;
    return this;
  }

  withStoredLevels(...orders: number[]): this {
    this.stored = orders.map(aStoredLevel);
    return this;
  }

  withPublishedLevels(...levels: unknown[]): this {
    this.published = levels;
    return this;
  }

  offline(): this {
    this.online = false;
    this.seedAnswer = { status: 'unavailable' };
    return this;
  }

  rejectingLevels(...ids: string[]): this {
    this.rejectedIds = ids;
    return this;
  }

  withoutValidator(): this {
    this.withValidator = false;
    return this;
  }

  withSeedConfig(entries: readonly SeedSettingsEntry[]): this {
    this.seedAnswer = { status: 'ok', entries };
    return this;
  }

  build() {
    const levelApi = new FakeLevelCatalogApi(this.published);
    levelApi.online = this.online;
    const levels = new FakeLevelStore(this.stored);
    const seedConfigs = new FakeSeedConfigStore();
    const events = new RecordingEventBus();
    const logger = new FakeLogger();
    const validators = new Map<GameId, ILevelValidator>(
      this.withValidator
        ? this.variants.map((variant) => [
            variant.gameId,
            new FakeLevelValidator(this.rejectedIds),
          ])
        : [],
    );
    const refresh = new RefreshContentUseCase({
      variants: this.variants,
      levelApi,
      levels,
      validators,
      seedApi: new FakeSeedConfigApi(this.seedAnswer),
      seedConfigs,
      events,
      logger,
    });
    return { refresh, levelApi, levels, seedConfigs, events, logger };
  }
}

export function aContentRefresh(): ContentRefreshBuilder {
  return new ContentRefreshBuilder();
}
