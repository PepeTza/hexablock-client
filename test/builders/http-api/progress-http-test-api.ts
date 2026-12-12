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
import { BASE_URL, HttpAdapterTestAPI } from './http-adapter-test-api';

/** A level as the progress contract writes it: completed levels only, `null` for no stars. */
export interface ContractLevel {
  readonly levelId: string;
  readonly bestScore: number;
  readonly stars: number | null;
}

const GAME = 'hexa-sort';

/**
 * Testing API: `HttpProgressApi` (`PUT /progress/{gameId}`, `GET /progress`)
 * for Hexa Sort progress. `given` sets what the server answers in the
 * contract's shape; `when` pushes the phone's progress, built by
 * `PlayerProgressMother`, or pulls the account's; `then` checks the request
 * and the progress the adapter turned the answer into.
 */
export class ProgressHttpTestAPI extends HttpAdapterTestAPI<
  ProgressPushResult | ProgressPullResult
> {
  private highScore = 0;

  givenTheHighScoreOnThePhone(highScore: number): this {
    this.highScore = highScore;
    return this;
  }

  givenTheServerMerges(...levels: ContractLevel[]): this {
    this.server.answering(200, progressContract(GAME, levels));
    return this;
  }

  givenTheServerMergesAnotherGame(): this {
    this.server.answering(200, progressContract('hexa-fit', []));
    return this;
  }

  givenAnUnreadableAnswer(): this {
    this.server.answering(200, { gameId: GAME, levels: 'none' });
    return this;
  }

  givenTheAccountProgressOnTheServer(...levels: ContractLevel[]): this {
    this.server.answering(200, { progress: [progressContract(GAME, levels)] });
    return this;
  }

  givenAnUnreadableProgressList(): this {
    this.server.answering(200, {
      progress: [{ gameId: GAME, levels: 'none' }],
    });
    return this;
  }

  whenThePhonePushes(...levels: SavedLevel[]): Promise<this> {
    return this.call(() =>
      this.adapter().push(
        PlayerProgressMother.withTheLevels(levels, {
          gameId: GAME,
          highScore: this.highScore,
        }),
        this.token(),
      ),
    );
  }

  whenTheAccountProgressIsPulled(): Promise<this> {
    return this.call(() => this.adapter().pull(this.token()));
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

  private adapter(): HttpProgressApi {
    return new HttpProgressApi(BASE_URL, this.server.request);
  }

  private token(): string {
    return AuthSessionMother.aPlayer().accessToken;
  }
}

function sortProgress(levels: readonly SavedLevel[]): PlayerProgress {
  return PlayerProgressMother.withTheLevels(levels, { gameId: GAME });
}

function progressContract(gameId: string, levels: readonly ContractLevel[]) {
  return { gameId, bestScore: 0, levels, updatedAt: '2026-11-29T10:00:00Z' };
}
