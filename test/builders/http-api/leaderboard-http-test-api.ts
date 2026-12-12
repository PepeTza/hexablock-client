import { HttpLeaderboardApi } from '@adapters/http/http-leaderboard-api';
import type {
  LeaderboardFetchResult,
  LeaderboardQuery,
  LeaderboardTable,
} from '@application/ports/leaderboard-api';
import type { GameId } from '@domain/progress/player-progress';

import { AuthSessionMother } from '../auth-session/auth-session-mother';
import { LeaderboardTableMother } from '../leaderboard/leaderboard-table-mother';
import {
  BASE_URL,
  type ContractAnswer,
  HttpAdapterTestAPI,
} from './http-adapter-test-api';

type TableAnswer =
  | 'with-the-player'
  | 'without-the-player'
  | 'unreadable-date'
  | 'unreadable-player-row';

/**
 * Testing API: `HttpLeaderboardApi` (`GET /leaderboard/{gameId}?levelId=`).
 * The server sends the table of `LeaderboardTableMother` for the query
 * opened, as the contract writes it (dates as ISO text).
 */
export class LeaderboardHttpTestAPI extends HttpAdapterTestAPI<
  LeaderboardFetchResult,
  TableAnswer
> {
  private query: LeaderboardQuery | undefined;

  constructor() {
    super({ kind: 'sends', answer: 'with-the-player' });
  }

  givenTheServerSendsTheTable(): this {
    return this.givenTheServerSends('with-the-player');
  }

  /** The player has no score in this table (CU-14 A3). */
  givenTheServerSendsATableWithoutThePlayer(): this {
    return this.givenTheServerSends('without-the-player');
  }

  givenATableWithAnUnreadablePlayerRow(): this {
    return this.givenTheServerSends('unreadable-player-row');
  }

  givenATableWithAnUnreadableDate(): this {
    return this.givenTheServerSends('unreadable-date');
  }

  whenThePlayerOpens(
    gameId: GameId,
    levelId: string | null = null,
  ): Promise<this> {
    const query = { gameId, levelId };
    this.query = query;
    return this.call((request) =>
      new HttpLeaderboardApi(BASE_URL, request).fetch(
        query,
        AuthSessionMother.aPlayer().accessToken,
      ),
    );
  }

  thenTheTableIsReturned(): this {
    expect(this.theResult()).toEqual({
      status: 'ok',
      table: tableFor(this.theQuery()),
    });
    return this;
  }

  thenTheTableHasNoRowOfThePlayer(): this {
    expect(this.theResult()).toEqual({
      status: 'ok',
      table: { ...tableFor(this.theQuery()), me: null },
    });
    return this;
  }

  thenTheAnswerIs(
    status: Exclude<LeaderboardFetchResult['status'], 'ok'>,
  ): this {
    expect(this.theResult()).toEqual({ status });
    return this;
  }

  /** The table of the query being opened, as the contract writes it. */
  protected contractOf(answer: TableAnswer): ContractAnswer {
    const table = tableFor(this.theQuery());
    return {
      status: 200,
      body: {
        gameId: table.gameId,
        levelId: table.levelId,
        entries: table.entries.map((entry) => ({
          ...entry,
          achievedAt: new Date(entry.achievedAt).toISOString(),
        })),
        me: meOf(table, answer),
        generatedAt:
          answer === 'unreadable-date'
            ? 'not-a-date'
            : new Date(table.generatedAt).toISOString(),
      },
    };
  }

  private theQuery(): LeaderboardQuery {
    if (this.query === undefined) {
      throw new Error('LeaderboardHttpTestAPI: call whenThePlayerOpens()');
    }
    return this.query;
  }
}

function tableFor({ gameId, levelId }: LeaderboardQuery): LeaderboardTable {
  return levelId === null
    ? LeaderboardTableMother.aGlobalTable(gameId)
    : LeaderboardTableMother.aLevelTable(gameId, levelId);
}

function meOf(table: LeaderboardTable, answer: TableAnswer): unknown {
  if (answer === 'without-the-player') return null;
  if (answer === 'unreadable-player-row') return { rank: 'second', score: 1 };
  return table.me;
}
