import { HttpLeaderboardApi } from '@adapters/http/http-leaderboard-api';
import type {
  LeaderboardFetchResult,
  LeaderboardQuery,
  LeaderboardTable,
} from '@application/ports/leaderboard-api';
import type { GameId } from '@domain/progress/player-progress';

import { AuthSessionMother } from '../auth-session/auth-session-mother';
import { LeaderboardTableMother } from '../leaderboard/leaderboard-table-mother';
import { BASE_URL, HttpAdapterTestAPI } from './http-adapter-test-api';

type TableAnswer =
  | 'with-the-player'
  | 'without-the-player'
  | 'unreadable-date'
  | 'unreadable-player-row';

/**
 * Testing API: `HttpLeaderboardApi` (`GET /leaderboard/{gameId}?levelId=`).
 * The server sends the table of `LeaderboardTableMother` for the query, as
 * the contract writes it (dates as ISO text).
 */
export class LeaderboardHttpTestAPI extends HttpAdapterTestAPI<LeaderboardFetchResult> {
  private answer: TableAnswer = 'with-the-player';
  private query: LeaderboardQuery | undefined;

  givenTheServerSendsTheTable(): this {
    this.answer = 'with-the-player';
    return this;
  }

  /** The player has no score in this table (CU-14 A3). */
  givenTheServerSendsATableWithoutThePlayer(): this {
    this.answer = 'without-the-player';
    return this;
  }

  givenATableWithAnUnreadablePlayerRow(): this {
    this.answer = 'unreadable-player-row';
    return this;
  }

  givenATableWithAnUnreadableDate(): this {
    this.answer = 'unreadable-date';
    return this;
  }

  whenThePlayerOpens(
    gameId: GameId,
    levelId: string | null = null,
  ): Promise<this> {
    const query = { gameId, levelId };
    this.query = query;
    if (!this.scripted)
      this.server.answering(200, contractOf(this.tableFor(query), this.answer));
    return this.call(() =>
      new HttpLeaderboardApi(BASE_URL, this.server.request).fetch(
        query,
        AuthSessionMother.aPlayer().accessToken,
      ),
    );
  }

  thenTheTableIsReturned(): this {
    expect(this.theResult()).toEqual({
      status: 'ok',
      table: this.tableFor(this.theQuery()),
    });
    return this;
  }

  thenTheTableHasNoRowOfThePlayer(): this {
    expect(this.theResult()).toEqual({
      status: 'ok',
      table: { ...this.tableFor(this.theQuery()), me: null },
    });
    return this;
  }

  thenTheAnswerIs(
    status: Exclude<LeaderboardFetchResult['status'], 'ok'>,
  ): this {
    expect(this.theResult()).toEqual({ status });
    return this;
  }

  private tableFor({ gameId, levelId }: LeaderboardQuery): LeaderboardTable {
    return levelId === null
      ? LeaderboardTableMother.aGlobalTable(gameId)
      : LeaderboardTableMother.aLevelTable(gameId, levelId);
  }

  private theQuery(): LeaderboardQuery {
    this.theResult();
    if (this.query === undefined) {
      throw new Error('LeaderboardHttpTestAPI: call whenThePlayerOpens()');
    }
    return this.query;
  }
}

function contractOf(table: LeaderboardTable, answer: TableAnswer) {
  return {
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
  };
}

function meOf(table: LeaderboardTable, answer: TableAnswer): unknown {
  if (answer === 'without-the-player') return null;
  if (answer === 'unreadable-player-row') return { rank: 'second', score: 1 };
  return table.me;
}
