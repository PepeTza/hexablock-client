import type { Either } from '@application/common/either';
import { AsyncCachingCommandServiceDecorator } from '@application/aspects/caching-decorator';

import { FakeClock } from '../fakes/fake-clock';
import {
  type CachedAnswer,
  type RunEnd,
  SequenceCommandService,
} from './sequence-command-service';

/** How long a cached answer is reused. */
export const CACHE_INTERVAL_MS = 60_000;

interface EarlierQuery {
  readonly query: string;
  readonly msAgo: number;
}

/**
 * Testing API: the caching aspect. `given` records an earlier query, how the
 * first run ends, whether the policy caches every answer and whether the
 * cache was cleared since or during the run; `when` replays that history on
 * a fake clock and runs the query; `then` checks how many times the
 * use case ran and which run the caller's answer came from.
 */
export class CachingTestAPI {
  private earlier: EarlierQuery | null = null;
  private firstAnswerRejected = false;
  private firstRunFails = false;
  private clearedSince = false;
  private clearedDuringTheRun = false;
  private cachesEveryAnswer = false;
  private useCase = new SequenceCommandService([]);
  private outcome: Either<Error, CachedAnswer> | undefined;
  private earlierOutcome: Either<Error, CachedAnswer> | undefined;

  givenTheQueryAlreadyRan(query: string, msAgo = 0): this {
    this.earlier = { query, msAgo };
    return this;
  }

  givenTheFirstAnswerIsRejectedByThePolicy(): this {
    this.firstAnswerRejected = true;
    return this;
  }

  givenTheFirstRunFails(): this {
    this.firstRunFails = true;
    return this;
  }

  givenThePolicyCachesEveryAnswer(): this {
    this.cachesEveryAnswer = true;
    return this;
  }

  givenTheCacheWasClearedSince(): this {
    this.clearedSince = true;
    return this;
  }

  /** The cache is cleared while the earlier query is still running (#330). */
  givenTheCacheIsClearedWhileTheQueryRuns(query: string): this {
    this.earlier = { query, msAgo: 0 };
    this.clearedDuringTheRun = true;
    return this;
  }

  async whenTheQueryRuns(query: string): Promise<this> {
    const clock = new FakeClock();
    this.useCase = new SequenceCommandService([this.firstRunEnd()]);
    const cache = new AsyncCachingCommandServiceDecorator<string, CachedAnswer>(
      this.useCase,
      clock,
      {
        ttlMs: CACHE_INTERVAL_MS,
        keyOf: (key) => key,
        shouldCache: (answer) => this.cachesEveryAnswer || answer.cacheable,
      },
    );
    if (this.earlier !== null) {
      const running = cache.execute(this.earlier.query);
      if (this.clearedDuringTheRun) cache.clear();
      this.earlierOutcome = await running;
      clock.advance(this.earlier.msAgo);
    }
    if (this.clearedSince) cache.clear();
    this.outcome = await cache.execute(query);
    return this;
  }

  thenTheUseCaseRanTimes(times: number): this {
    expect(this.useCase.runCount()).toBe(times);
    return this;
  }

  thenTheAnswerComesFromRun(run: number): this {
    expect(this.outcome?.isRight()).toBe(true);
    expect(
      this.outcome?.fold(
        () => null,
        (answer) => answer.run,
      ),
    ).toBe(run);
    return this;
  }

  /** The earlier caller still got its own answer, even if it was not kept. */
  thenTheEarlierCallerGotTheAnswerOfRun(run: number): this {
    expect(
      this.earlierOutcome?.fold(
        () => null,
        (answer) => answer.run,
      ),
    ).toBe(run);
    return this;
  }

  private firstRunEnd(): RunEnd {
    if (this.firstRunFails) return 'fails';
    return this.firstAnswerRejected ? 'not-cacheable' : 'cacheable';
  }
}
