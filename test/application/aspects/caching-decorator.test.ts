import { AsyncCachingCommandServiceDecorator } from '@application/aspects/caching-decorator';
import { Either } from '@application/common/either';
import type { AsyncCommandService } from '@application/use-cases/use-case';
import { SteppingClock } from '@test/builders/leaderboard-test-builder';

type SampleResult = { readonly ok: boolean; readonly run: number };

class SequenceService implements AsyncCommandService<string, SampleResult> {
  runs = 0;

  constructor(
    private readonly results: readonly Either<Error, SampleResult>[],
  ) {}

  execute(): Promise<Either<Error, SampleResult>> {
    const index = Math.min(this.runs, this.results.length - 1);
    this.runs += 1;
    const answer = this.results[index];
    return Promise.resolve(answer ?? Either.left(new Error('empty')));
  }
}

function aCache(
  inner: AsyncCommandService<string, SampleResult>,
  clock: SteppingClock,
) {
  return new AsyncCachingCommandServiceDecorator(inner, clock, {
    ttlMs: 60_000,
    keyOf: (key) => key,
    shouldCache: (value) => value.ok,
  });
}

describe('AsyncCachingCommandServiceDecorator', () => {
  it('should_reuse_the_result_when_the_same_query_repeats_within_the_interval', async () => {
    // Arrange
    const clock = new SteppingClock();
    const inner = new SequenceService([
      Either.right({ ok: true, run: 1 }),
      Either.right({ ok: true, run: 2 }),
    ]);
    const cache = aCache(inner, clock);

    // Act
    const first = await cache.execute('hexa-lines');
    clock.advance(59_999);
    const second = await cache.execute('hexa-lines');

    // Assert
    expect(inner.runs).toBe(1);
    expect(first.isRight() && first.value).toEqual({ ok: true, run: 1 });
    expect(second.isRight() && second.value).toEqual({ ok: true, run: 1 });
  });

  it('should_run_the_use_case_again_when_the_interval_has_passed', async () => {
    // Arrange
    const clock = new SteppingClock();
    const inner = new SequenceService([
      Either.right({ ok: true, run: 1 }),
      Either.right({ ok: true, run: 2 }),
    ]);
    const cache = aCache(inner, clock);

    // Act
    await cache.execute('hexa-lines');
    clock.advance(60_000);
    const refreshed = await cache.execute('hexa-lines');

    // Assert
    expect(inner.runs).toBe(2);
    expect(refreshed.isRight() && refreshed.value).toEqual({
      ok: true,
      run: 2,
    });
  });

  it('should_keep_separate_entries_when_the_queries_differ', async () => {
    // Arrange
    const clock = new SteppingClock();
    const inner = new SequenceService([
      Either.right({ ok: true, run: 1 }),
      Either.right({ ok: true, run: 2 }),
    ]);
    const cache = aCache(inner, clock);

    // Act
    const globalTable = await cache.execute('hexa-fit|global');
    const levelTable = await cache.execute('hexa-fit|level-3');

    // Assert
    expect(inner.runs).toBe(2);
    expect(globalTable.isRight() && globalTable.value.run).toBe(1);
    expect(levelTable.isRight() && levelTable.value.run).toBe(2);
  });

  it('should_not_cache_when_the_policy_rejects_the_result', async () => {
    // Arrange
    const clock = new SteppingClock();
    const inner = new SequenceService([
      Either.right({ ok: false, run: 1 }),
      Either.right({ ok: true, run: 2 }),
    ]);
    const cache = aCache(inner, clock);

    // Act
    const first = await cache.execute('hexa-lines');
    const second = await cache.execute('hexa-lines');

    // Assert
    expect(inner.runs).toBe(2);
    expect(first.isRight() && first.value.ok).toBe(false);
    expect(second.isRight() && second.value.run).toBe(2);
  });

  it('should_not_cache_when_the_use_case_fails', async () => {
    // Arrange
    const clock = new SteppingClock();
    const inner = new SequenceService([
      Either.left(new Error('boom')),
      Either.right({ ok: true, run: 2 }),
    ]);
    const cache = aCache(inner, clock);

    // Act
    const first = await cache.execute('hexa-lines');
    const second = await cache.execute('hexa-lines');

    // Assert
    expect(inner.runs).toBe(2);
    expect(first.isLeft()).toBe(true);
    expect(second.isRight() && second.value.run).toBe(2);
  });

  it('should_run_the_use_case_again_when_the_cache_was_cleared', async () => {
    // Arrange
    const clock = new SteppingClock();
    const inner = new SequenceService([
      Either.right({ ok: true, run: 1 }),
      Either.right({ ok: true, run: 2 }),
    ]);
    const cache = aCache(inner, clock);

    // Act
    await cache.execute('hexa-lines');
    cache.clear();
    const afterClear = await cache.execute('hexa-lines');

    // Assert
    expect(inner.runs).toBe(2);
    expect(afterClear.isRight() && afterClear.value.run).toBe(2);
  });
});
