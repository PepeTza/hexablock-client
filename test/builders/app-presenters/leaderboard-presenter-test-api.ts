import { LanguageTexts } from '@adapters/presentation/i18n/text-source';
import { LeaderboardPresenter } from '@adapters/presentation/leaderboard/leaderboard-presenter';
import type {
  LeaderboardRow,
  LeaderboardTableOption,
  LeaderboardVariantOption,
  LeaderboardViewModel,
} from '@adapters/presentation/leaderboard/leaderboard-view-model';
import type {
  LeaderboardQuery,
  LeaderboardTable,
} from '@application/ports/leaderboard-api';
import type { ILevelSummary } from '@application/ports/level-repository';
import {
  GetLeaderboardUseCase,
  type LeaderboardResult,
} from '@application/use-cases/get-leaderboard';
import {
  type LevelSelection,
  type LoadLevelsInput,
  LoadLevelsUseCase,
} from '@application/use-cases/load-levels';
import type { AsyncCommandService } from '@application/use-cases/use-case';
import type { GameId } from '@domain/progress/player-progress';

import { AuthSessionMother } from '../auth-session/auth-session-mother';
import {
  type SessionState,
  storedSessionFor,
} from '../auth-session/session-state';
import { InMemoryAuthSessionStore } from '../fakes/in-memory-auth-session-store';
import { InMemoryLevelRepository } from '../fakes/in-memory-level-repository';
import { InMemoryProgressRepository } from '../fakes/in-memory-progress-repository';
import {
  InMemoryLeaderboardServer,
  type LeaderboardServerMood,
} from '../leaderboard/in-memory-leaderboard-server';
import { LeaderboardTableMother } from '../leaderboard/leaderboard-table-mother';
import { aFailingUseCase, type UseCaseFailure } from './failing-use-case';
import { RecordedMenu } from './recorded-menu';

/** The variant every table of these tests belongs to. */
const GAME: GameId = 'hexa-lines';

type TableKind =
  | 'player-in-the-top'
  | 'player-outside-the-top'
  | 'player-without-score'
  | 'empty';

/**
 * Testing API: the leaderboard screen's presenter (CU-14, RN-34). `given`
 * records the menu's variants, the levels each one lists, the table the
 * server holds, how it answers and the session; `when` builds the presenter,
 * in English, with the menu built by `MenuEntryMother`, on the real
 * `GetLeaderboardUseCase` (with
 * `InMemoryLeaderboardServer`) and `LoadLevelsUseCase`, and asks it for the
 * variants, the tables of a variant or a table; `then` checks what it
 * returned.
 */
export class LeaderboardPresenterTestAPI {
  private readonly menu = new RecordedMenu();
  private readonly levels: ILevelSummary[] = [];
  private table: TableKind | null = null;
  private mood: LeaderboardServerMood = 'answers';
  private session: SessionState = 'active';
  private leaderboardFailure: UseCaseFailure | null = null;
  private levelsFailure: UseCaseFailure | null = null;
  private viewModel: LeaderboardViewModel | undefined;
  private options: readonly LeaderboardTableOption[] | undefined;
  private variants: readonly LeaderboardVariantOption[] | undefined;

  // GIVEN
  givenAHighScoreVariant(gameId: GameId, name: string): this {
    this.menu.add('high-score', gameId, name);
    return this;
  }

  givenALevelBasedVariant(gameId: GameId, name: string): this {
    this.menu.add('levels', gameId, name);
    return this;
  }

  /** The levels `gameId` lists, in this order. */
  givenTheLevelsOf(gameId: GameId, ...levelIds: string[]): this {
    levelIds.forEach((id, index) =>
      this.levels.push({ id, gameId, order: index + 1 }),
    );
    return this;
  }

  /** The levels `gameId` lists, with explicit catalog orders. */
  givenTheLevelsWithOrders(
    gameId: GameId,
    ...levels: readonly { readonly id: string; readonly order: number }[]
  ): this {
    levels.forEach(({ id, order }) => this.levels.push({ id, gameId, order }));
    return this;
  }

  givenTheLevelsCannotBeLoaded(failure: UseCaseFailure): this {
    this.levelsFailure = failure;
    return this;
  }

  givenThePlayerIsInTheTop(): this {
    this.table = 'player-in-the-top';
    return this;
  }

  givenThePlayerIsOutsideTheTop(): this {
    this.table = 'player-outside-the-top';
    return this;
  }

  givenThePlayerHasNoScoreYet(): this {
    this.table = 'player-without-score';
    return this;
  }

  givenNobodyHasScoredYet(): this {
    this.table = 'empty';
    return this;
  }

  /** Names the starting condition: the server holds no table. */
  givenTheTableDoesNotExist(): this {
    this.table = null;
    return this;
  }

  givenTheServerIsOffline(): this {
    this.mood = 'offline';
    return this;
  }

  /** The server answers that the token expired (`401`). */
  givenTheServerRejectsTheToken(): this {
    this.mood = 'rejects-token';
    return this;
  }

  givenTheSessionIs(state: Exclude<SessionState, 'active'>): this {
    this.session = state;
    return this;
  }

  givenTheLeaderboardFails(failure: UseCaseFailure): this {
    this.leaderboardFailure = failure;
    return this;
  }

  // WHEN
  async whenThePlayerOpensTheTable(
    query: LeaderboardQuery = { gameId: GAME, levelId: null },
  ): Promise<this> {
    this.viewModel = await this.presenter().load(query);
    return this;
  }

  async whenThePlayerChoosesTheVariant(gameId: GameId): Promise<this> {
    this.options = await this.presenter().tableOptions(gameId);
    return this;
  }

  whenThePlayerOpensTheScreen(): this {
    this.variants = this.presenter().variants();
    return this;
  }

  // THEN
  thenTheRowsAre(...rows: LeaderboardRow[]): this {
    expect(this.theTable().rows).toEqual(rows);
    return this;
  }

  thenNoRowIsThePlayer(): this {
    expect(this.theTable().rows.filter(({ isMe }) => isMe)).toEqual([]);
    return this;
  }

  thenThePositionReads(meLabel: string): this {
    expect(this.theTable().meLabel).toBe(meLabel);
    return this;
  }

  /** The label shown when the table has no rows, or `null`. */
  thenTheEmptyLabelIs(emptyLabel: string | null): this {
    expect(this.theTable().emptyLabel).toBe(emptyLabel);
    return this;
  }

  thenAnAccountIsAskedFor(message: string, actionLabel: string): this {
    expect(this.viewModel).toEqual({
      kind: 'account-required',
      message,
      actionLabel,
    });
    return this;
  }

  thenTheNoticeReads(message: string): this {
    expect(this.viewModel).toEqual({ kind: 'notice', message });
    return this;
  }

  thenTheTablesOfferedAre(...options: LeaderboardTableOption[]): this {
    expect(this.options).toEqual(options);
    return this;
  }

  thenTheVariantsOfferedAre(...variants: LeaderboardVariantOption[]): this {
    expect(this.variants).toEqual(variants);
    return this;
  }

  private presenter(): LeaderboardPresenter {
    return new LeaderboardPresenter({
      getLeaderboard: this.theLeaderboard(),
      loadLevels: this.theLevelList(),
      variants: this.menu.build(),
      texts: new LanguageTexts('en'),
    });
  }

  private theLeaderboard(): AsyncCommandService<
    LeaderboardQuery,
    LeaderboardResult
  > {
    if (this.leaderboardFailure !== null)
      return aFailingUseCase(this.leaderboardFailure);
    const server = new InMemoryLeaderboardServer(
      AuthSessionMother.aPlayer().accessToken,
      this.mood,
    );
    if (this.table !== null) server.holding(tableOf(this.table));
    return new GetLeaderboardUseCase({
      api: server,
      sessions: new InMemoryAuthSessionStore(storedSessionFor(this.session)),
    });
  }

  private theLevelList(): AsyncCommandService<LoadLevelsInput, LevelSelection> {
    if (this.levelsFailure !== null) return aFailingUseCase(this.levelsFailure);
    const levels = new InMemoryLevelRepository();
    this.levels.forEach((level) => levels.add(level));
    return new LoadLevelsUseCase({
      levels,
      progress: new InMemoryProgressRepository(),
    });
  }

  /** The table a `when` opened; a `then` without it fails. */
  private theTable(): Extract<LeaderboardViewModel, { kind: 'table' }> {
    expect(this.viewModel?.kind).toBe('table');
    if (this.viewModel?.kind !== 'table') throw new Error('No table shown');
    return this.viewModel;
  }
}

function tableOf(kind: TableKind): LeaderboardTable {
  const tables: Record<TableKind, () => LeaderboardTable> = {
    'player-in-the-top': () => LeaderboardTableMother.aGlobalTable(GAME),
    'player-outside-the-top': () =>
      LeaderboardTableMother.aTableWithThePlayerOutsideTheTop(GAME),
    'player-without-score': () =>
      LeaderboardTableMother.aTableWithoutTheirScore(GAME),
    empty: () => LeaderboardTableMother.anEmptyTable(GAME),
  };
  return tables[kind]();
}
