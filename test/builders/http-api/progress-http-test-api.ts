import { HttpProgressApi } from '@adapters/http/http-progress-api';
import type {
  ProgressPullResult,
  ProgressPushResult,
} from '@application/ports/progress-api';
import type { PlayerProgress } from '@domain/progress/player-progress';

import { AuthSessionMother } from '../auth-session/auth-session-mother';
import {
  PlayerProgressMother,
  type SavedLevel,
} from '../player-progress/player-progress-mother';
import {
  type ContractAnswer,
  HttpAdapterTestAPI,
  httpClientFor,
  type Request,
} from './http-adapter-test-api';

/** A level as the progress contract writes it: completed levels only, `null` for no stars. */
export interface ContractLevel {
  readonly levelId: string;
  readonly bestScore: number;
  readonly stars: number | null;
}

type ProgressAnswer =
  | { readonly merges: readonly ContractLevel[] }
  | { readonly holds: readonly ContractLevel[] }
  | 'another-game'
  | 'unreadable-answer'
  | 'unreadable-list'
  | 'fractional-best-score'
  | 'fractional-level-score'
  | 'fractional-stars';

const GAME = 'hexa-sort';

/** The server's high score in its answers; these tests read only the levels. */
const SERVER_BEST_SCORE = 0;

/** When the server last changed the progress; the adapter ignores it. */
const SERVER_UPDATED_AT = '2026-11-29T10:00:00Z';

/**
 * Testing API: `HttpProgressApi` (`PUT /progress/{gameId}`, `GET /progress`)
 * for Hexa Sort progress. `given` records what the server answers; `when`
 * pushes the phone's progress, built by `PlayerProgressMother`, or pulls the
 * account's; `then` checks the request and the progress the adapter turned
 * the answer into.
 */
export class ProgressHttpTestAPI extends HttpAdapterTestAPI<
  ProgressPushResult | ProgressPullResult,
  ProgressAnswer
> {
  private highScore = 0;

  constructor() {
    super({ kind: 'sends', answer: { merges: [] } });
  }

  givenTheHighScoreOnThePhone(highScore: number): this {
    this.highScore = highScore;
    return this;
  }

  givenTheServerMerges(...levels: ContractLevel[]): this {
    return this.givenTheServerSends({ merges: levels });
  }

  givenTheServerMergesAnotherGame(): this {
    return this.givenTheServerSends('another-game');
  }

  givenAnUnreadableAnswer(): this {
    return this.givenTheServerSends('unreadable-answer');
  }

  givenTheAccountProgressOnTheServer(...levels: ContractLevel[]): this {
    return this.givenTheServerSends({ holds: levels });
  }

  givenAnUnreadableProgressList(): this {
    return this.givenTheServerSends('unreadable-list');
  }

  givenAFractionalBestScore(): this {
    return this.givenTheServerSends('fractional-best-score');
  }

  givenAFractionalLevelScore(): this {
    return this.givenTheServerSends('fractional-level-score');
  }

  givenAFractionalStars(): this {
    return this.givenTheServerSends('fractional-stars');
  }

  whenThePhonePushes(...levels: SavedLevel[]): Promise<this> {
    return this.call((request) =>
      this.adapter(request).push(
        PlayerProgressMother.withTheLevels(levels, {
          gameId: GAME,
          highScore: this.highScore,
        }),
        this.token(),
      ),
    );
  }

  whenTheAccountProgressIsPulled(): Promise<this> {
    return this.call((request) => this.adapter(request).pull(this.token()));
  }

  thenTheMergedProgressIs(...levels: SavedLevel[]): this {
    expect(this.theResult()).toEqual({
      status: 'merged',
      progress: sortProgress(levels),
    });
    return this;
  }

  thenThePulledProgressIs(...levels: SavedLevel[]): this {
    expect(this.theResult()).toEqual({
      status: 'ok',
      progress: [sortProgress(levels)],
    });
    return this;
  }

  thenTheAnswerIs(status: 'invalid' | 'unauthorized' | 'retry-later'): this {
    expect(this.theResult()).toEqual({ status });
    return this;
  }

  protected contractOf(answer: ProgressAnswer): ContractAnswer {
    if (answer === 'another-game')
      return { status: 200, body: progressContract('hexa-fit', []) };
    if (answer === 'unreadable-answer')
      return { status: 200, body: { gameId: GAME, levels: 'none' } };
    if (answer === 'unreadable-list')
      return {
        status: 200,
        body: { progress: [{ gameId: GAME, levels: 'none' }] },
      };
    if (answer === 'fractional-best-score')
      return {
        status: 200,
        body: { ...progressContract(GAME, []), bestScore: 10.5 },
      };
    if (answer === 'fractional-level-score')
      return {
        status: 200,
        body: progressContract(GAME, [
          { levelId: 'sort-01', bestScore: 100.5, stars: null },
        ]),
      };
    if (answer === 'fractional-stars')
      return {
        status: 200,
        body: progressContract(GAME, [
          { levelId: 'sort-01', bestScore: 100, stars: 2.5 },
        ]),
      };
    if ('holds' in answer)
      return {
        status: 200,
        body: { progress: [progressContract(GAME, answer.holds)] },
      };
    return { status: 200, body: progressContract(GAME, answer.merges) };
  }

  private adapter(request: Request): HttpProgressApi {
    return new HttpProgressApi(httpClientFor(request));
  }

  private token(): string {
    return AuthSessionMother.aPlayer().accessToken;
  }
}

function sortProgress(levels: readonly SavedLevel[]): PlayerProgress {
  return PlayerProgressMother.withTheLevels(levels, { gameId: GAME });
}

function progressContract(gameId: string, levels: readonly ContractLevel[]) {
  return {
    gameId,
    bestScore: SERVER_BEST_SCORE,
    levels,
    updatedAt: SERVER_UPDATED_AT,
  };
}
