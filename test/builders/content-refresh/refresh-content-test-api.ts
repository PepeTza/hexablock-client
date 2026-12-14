import type { Either } from '@application/common/either';
import type { SeedSettingsEntry } from '@application/ports/admin-seed-config-repository';
import type {
  ILevelCatalogApi,
  LevelDownload,
} from '@application/ports/level-catalog-api';
import {
  RefreshContentUseCase,
  type RefreshableVariant,
  type RefreshContentReport,
} from '@application/use-cases/refresh-content';
import { LevelBuilder } from '@domain/content/level-builder';
import type { SeedConfig } from '@domain/content/seed-config';
import type { GameId } from '@domain/progress/player-progress';

import { InMemoryLevelStore } from '../fakes/in-memory-level-store';
import { RecordingEventBus } from '../fakes/recording-event-bus';
import { RecordingLogger } from '../fakes/recording-logger';
import {
  LevelDataMother,
  type LevelData,
  type LevelDataOverrides,
} from '../level-builder/level-data-mother';
import {
  InMemoryBoardConfigStore,
  InMemorySeedConfigStore,
  type LevelRequest,
  ListValidator,
  ScriptedBoardConfigApi,
  ScriptedLevelCatalogApi,
  ScriptedSeedConfigApi,
} from './content-servers';

/** The default variant: Hexa Sort has both levels and a seed. */
const SORT: RefreshableVariant = {
  gameId: 'hexa-sort',
  usesLevels: true,
  usesSeed: true,
};

/** The level whose seed the downloaded configuration sets. */
const SEEDED_LEVEL = 'sort-1';

/**
 * Testing API: the phone refreshes its content (CU-15). `given` records the
 * orders of the levels stored and published, which published level is
 * malformed, repeated, of another variant or refused, the seed the server
 * sends and the variants refreshed; `when` builds the levels with
 * `LevelDataMother`, the server and store fakes and `RefreshContentUseCase`,
 * and refreshes; `then` checks what the phone asked for, stored, logged and
 * announced, and the report. Hexa Sort is the variant unless others are
 * given; a level of order `n` has the id `sort-n`.
 */
export class RefreshContentTestAPI {
  private readonly variants: RefreshableVariant[] = [];
  private readonly storedOrders: number[] = [];
  private readonly publishedOrders: number[] = [];
  private readonly reusedIds: {
    readonly storedOrder: number;
    readonly publishedOrder: number;
  }[] = [];
  private readonly conflictingOrders: number[] = [];
  private readonly malformed = new Set<number>();
  private readonly repeated = new Set<number>();
  private readonly foreign = new Map<number, GameId>();
  private readonly refused: number[] = [];
  private validated = true;
  private reachable = true;
  private seed: SeedConfig | null = null;
  private seedAlreadyStored = false;
  private levelApi: RequestTrackingCatalogApi | undefined;
  private readonly levels = new InMemoryLevelStore();
  private readonly seedConfigs = new InMemorySeedConfigStore();
  private boardRadius = 2;
  private boardApi: ScriptedBoardConfigApi | undefined;
  private readonly boardConfigs = new InMemoryBoardConfigStore();
  private readonly events = new RecordingEventBus();
  private readonly logger = new RecordingLogger();
  private outcome: Either<Error, RefreshContentReport> | undefined;

  givenTheStoredLevels(...orders: number[]): this {
    this.storedOrders.push(...orders);
    return this;
  }

  givenThePublishedLevels(...orders: number[]): this {
    this.publishedOrders.push(...orders);
    return this;
  }

  givenThePublishedLevelIsMalformed(order: number): this {
    this.malformed.add(order);
    return this;
  }

  /** The server sends a second copy of the level right after it. */
  givenTheServerRepeatsTheLevel(order: number): this {
    this.repeated.add(order);
    return this;
  }

  /** The server publishes a level reusing a stored level's id at `publishedOrder`. */
  givenTheServerPublishesALevelReusingStoredId(
    storedOrder: number,
    publishedOrder: number,
  ): this {
    this.reusedIds.push({ storedOrder, publishedOrder });
    return this;
  }

  /** The server sends a level with a new id at an already-stored order, ignoring `after`. */
  givenTheServerSendsAConflictingLevelAtStoredOrder(order: number): this {
    this.conflictingOrders.push(order);
    return this;
  }

  givenThePublishedLevelBelongsTo(order: number, gameId: GameId): this {
    this.foreign.set(order, gameId);
    return this;
  }

  givenTheValidatorRefusesTheLevel(order: number): this {
    this.refused.push(order);
    return this;
  }

  givenTheVariantHasNoValidator(): this {
    this.validated = false;
    return this;
  }

  givenTheServerCannotBeReached(): this {
    this.reachable = false;
    return this;
  }

  givenTheServerFixesTheSeed(value: number): this {
    this.seed = { mode: 'fixed', value };
    return this;
  }

  givenTheServerSendsARandomSeed(): this {
    this.seed = { mode: 'random' };
    return this;
  }

  givenThePhoneAlreadyHasThatSeedConfig(): this {
    this.seedAlreadyStored = true;
    return this;
  }

  givenAVariantWithOnlyLevels(gameId: GameId): this {
    this.variants.push({ gameId, usesLevels: true, usesSeed: false });
    return this;
  }

  givenAVariantWithOnlyASeed(gameId: GameId): this {
    this.variants.push({ gameId, usesLevels: false, usesSeed: true });
    return this;
  }

  givenAVariantWithABoardConfig(gameId: GameId): this {
    this.variants.push({ gameId, usesLevels: false, usesSeed: false });
    return this;
  }

  givenTheServerSendsTheBoardRadius(radius: number): this {
    this.boardRadius = radius;
    return this;
  }

  givenThePhoneCachedTheBoardRadius(gameId: GameId, radius: number): this {
    this.boardConfigs.holding(gameId, radius);
    return this;
  }

  async whenTheContentIsRefreshed(): Promise<this> {
    const variants = this.variants.length > 0 ? this.variants : [SORT];
    this.levels.holding(
      this.storedOrders.map((order) => LevelBuilder.fromData(levelData(order))),
    );
    if (this.seedAlreadyStored) {
      this.seedConfigs.holding(SORT.gameId, this.seedEntries());
    }
    const scripted = new ScriptedLevelCatalogApi(
      this.publishedLevels(),
      this.reachable,
    );
    this.levelApi =
      this.conflictingOrders.length > 0
        ? new ConflictingOrderCatalogApi(
            scripted,
            this.conflictingOrders.map((order) =>
              levelData(order, { id: conflictIdOf(order) }),
            ),
          )
        : scripted;
    this.boardApi = new ScriptedBoardConfigApi(
      this.boardRadius,
      this.reachable,
    );
    const validator = new ListValidator(this.refused.map(idOf));
    const refresh = new RefreshContentUseCase({
      variants,
      levelApi: this.levelApi,
      levels: this.levels,
      validators: new Map(
        this.validated ? variants.map(({ gameId }) => [gameId, validator]) : [],
      ),
      seedApi: new ScriptedSeedConfigApi(this.seedEntries(), this.reachable),
      seedConfigs: this.seedConfigs,
      boardApi: this.boardApi,
      boardConfigs: this.boardConfigs,
      events: this.events,
      logger: this.logger,
    });
    this.outcome = await refresh.execute();
    return this;
  }

  thenItAsksForTheLevelsAfter(order: number): this {
    expect(this.theLevelApi().requests()).toEqual([
      { gameId: SORT.gameId, after: order },
    ]);
    return this;
  }

  thenItAsksForTheLevelsOfOnly(...gameIds: GameId[]): this {
    const asked = this.theLevelApi()
      .requests()
      .map(({ gameId }) => gameId);
    expect(asked).toEqual(gameIds);
    return this;
  }

  thenThePhoneHasTheLevels(...levelIds: string[]): this {
    expect(this.levels.ids()).toEqual(levelIds);
    return this;
  }

  thenThePhoneUsesTheFixedSeed(value: number): this {
    expect(this.seedConfigs.entriesOf(SORT.gameId)).toEqual([
      { levelId: SEEDED_LEVEL, config: { mode: 'fixed', value } },
    ]);
    return this;
  }

  thenOnlyTheseVariantsHaveASeedConfig(...gameIds: GameId[]): this {
    expect(this.seedConfigs.gameIds()).toEqual(gameIds);
    return this;
  }

  thenItAsksForTheBoardConfigOfOnly(...gameIds: GameId[]): this {
    expect(this.boardApi?.askedFor).toEqual(gameIds);
    return this;
  }

  async thenThePhoneCachesTheBoardRadius(
    gameId: GameId,
    radius: number,
  ): Promise<this> {
    expect(await this.boardConfigs.read(gameId)).toBe(radius);
    return this;
  }

  thenOneWarningIsLogged(): this {
    expect(this.logger.warnings()).toHaveLength(1);
    return this;
  }

  async thenTheStoredLevelKeepsOrder(
    storedOrder: number,
    expectedOrder: number,
  ): Promise<this> {
    const stored = await this.levels.findByGame(SORT.gameId);
    const match = stored.find((level) => level.id === idOf(storedOrder));
    expect(match?.order).toBe(expectedOrder);
    return this;
  }

  thenTheStopReasonMentionsDuplicateIdAt(
    storedOrder: number,
    incomingOrder: number,
  ): this {
    const reason = this.firstWarningReason();
    expect(reason).toContain(idOf(storedOrder));
    expect(reason).toContain(`order ${storedOrder}`);
    expect(incomingOrder).toBeGreaterThan(storedOrder);
    return this;
  }

  thenTheStopReasonMentionsConflictingOrder(order: number): this {
    const reason = this.firstWarningReason();
    expect(reason).toContain(conflictIdOf(order));
    expect(reason).toContain(idOf(order));
    expect(reason).toContain(`order ${order}`);
    return this;
  }

  thenTheRefreshIsAnnouncedFor(...gameIds: GameId[]): this {
    expect(this.events.events()).toEqual([
      { type: 'ContentRefreshed', gameIds },
    ]);
    return this;
  }

  thenNothingIsAnnounced(): this {
    expect(this.events.events()).toEqual([]);
    return this;
  }

  thenTheReportSays(report: Partial<RefreshContentReport>): this {
    const value = this.theOutcome().fold(
      (error) => {
        throw error;
      },
      (refreshed) => refreshed,
    );
    expect(value).toMatchObject(report);
    return this;
  }

  private publishedLevels(): LevelData[] {
    const published = this.publishedOrders.flatMap((order) => {
      const overrides: LevelDataOverrides = {};
      if (this.malformed.has(order)) overrides.publishedAt = 'yesterday';
      const gameId = this.foreign.get(order);
      if (gameId !== undefined) overrides.gameId = gameId;
      const level = levelData(order, overrides);
      return this.repeated.has(order)
        ? [level, levelData(order, { ...overrides, id: 'copy' })]
        : [level];
    });
    const reused = this.reusedIds.map(({ storedOrder, publishedOrder }) =>
      levelData(publishedOrder, { id: idOf(storedOrder) }),
    );
    return [...reused, ...published].sort((a, b) =>
      typeof a.order === 'number' && typeof b.order === 'number'
        ? a.order - b.order
        : 0,
    );
  }

  private firstWarningReason(): string {
    const [warning] = this.logger.warnings();
    const reason = warning?.context?.reason;
    if (typeof reason !== 'string') {
      throw new Error('Expected a warning with a string reason');
    }
    return reason;
  }

  private seedEntries(): readonly SeedSettingsEntry[] {
    return this.seed === null
      ? []
      : [{ levelId: SEEDED_LEVEL, config: this.seed }];
  }

  private theLevelApi(): RequestTrackingCatalogApi {
    if (this.levelApi === undefined) {
      throw new Error(
        'RefreshContentTestAPI: call whenTheContentIsRefreshed()',
      );
    }
    return this.levelApi;
  }

  private theOutcome(): Either<Error, RefreshContentReport> {
    if (this.outcome === undefined) {
      throw new Error(
        'RefreshContentTestAPI: call whenTheContentIsRefreshed()',
      );
    }
    return this.outcome;
  }
}

function idOf(order: number): string {
  return `sort-${order}`;
}

function conflictIdOf(order: number): string {
  return `sort-conflict-${order}`;
}

interface RequestTrackingCatalogApi extends ILevelCatalogApi {
  requests(): readonly LevelRequest[];
}

class ConflictingOrderCatalogApi implements RequestTrackingCatalogApi {
  constructor(
    private readonly inner: ScriptedLevelCatalogApi,
    private readonly conflicts: readonly LevelData[],
  ) {}

  async fetchAfter(gameId: GameId, after: number): Promise<LevelDownload> {
    const response = await this.inner.fetchAfter(gameId, after);
    if (response.status === 'unavailable') return response;
    return {
      status: 'ok',
      levels: [...this.conflicts, ...response.levels],
    };
  }

  requests(): readonly LevelRequest[] {
    return this.inner.requests();
  }
}

/** A published Hexa Sort level as the server sends it (`api-contracts.md` §6). */
function levelData(
  order: number,
  overrides: LevelDataOverrides = {},
): LevelData {
  return LevelDataMother.aLevelData({
    id: idOf(order),
    gameId: SORT.gameId,
    order,
    spec: { radius: 2, goals: order },
    ...overrides,
  });
}
