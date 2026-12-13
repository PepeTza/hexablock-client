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
  type ContractAnswer,
  HttpAdapterTestAPI,
  httpClientFor,
} from './http-adapter-test-api';

type TableAnswer =
  | 'with-the-player'
  | 'without-the-player'
  | 'unreadable-date'
  | 'unreadable-player-row'
  | 'fractional-entry-rank'
  | 'fractional-entry-score'
  | 'fractional-player-rank'
  | 'fractional-player-score';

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

  givenATableWithAFractionalEntryRank(): this {
    return this.givenTheServerSends('fractional-entry-rank');
  }

  givenATableWithAFractionalEntryScore(): this {
    return this.givenTheServerSends('fractional-entry-score');
  }

  givenATableWithAFractionalPlayerRank(): this {
    return this.givenTheServerSends('fractional-player-rank');
  }

  givenATableWithAFractionalPlayerScore(): this {
    return this.givenTheServerSends('fractional-player-score');
  }

  whenThePlayerOpens(
    gameId: GameId,
    levelId: string | null = null,
  ): Promise<this> {
    const query = { gameId, levelId };
    this.query = query;
    return this.call((request) =>
      new HttpLeaderboardApi(httpClientFor(request)).fetch(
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
        entries: table.entries.map((entry, index) => ({
          ...entry,
          rank:
            index === 0 && answer === 'fractional-entry-rank'
              ? 1.5
              : entry.rank,
          score:
            index === 0 && answer === 'fractional-entry-score'
              ? 99.5
              : entry.score,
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
  if (answer === 'fractional-player-rank' && table.me !== null)
    return { ...table.me, rank: 2.5 };
  if (answer === 'fractional-player-score' && table.me !== null)
    return { ...table.me, score: 10.5 };
  return table.me;
}
