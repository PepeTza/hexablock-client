import type { Either } from '../common/either';
import type { IClock } from '../ports/logger';
import type { AsyncCommandService } from '../use-cases/use-case';

/**
 * How long a result is kept, which command it belongs to and which results
 * are worth keeping. All of it is data or injected policy, so the aspect
 * inspects no command or result type.
 */
export interface CachePolicy<TCommand, TResult> {
  readonly ttlMs: number;
  keyOf(command: TCommand): string;
  shouldCache(result: TResult): boolean;
}

interface CacheEntry<TResult> {
  readonly result: Either<Error, TResult>;
  readonly storedAt: number;
}

/**
 * Decorator (`<<aspect>>`, Mark Seemann Ch. 10, ADR-06, statement 3.5:
 * cache): keeps a successful result for a short interval, so repeating the
 * same query right away (reopening the leaderboard, CU-14) does not repeat
 * the request. Failures (`Left`) and results the policy rejects (for example
 * "offline") are never kept. `clear()` drops everything, for when the result
 * depends on who is logged in.
 */
export class AsyncCachingCommandServiceDecorator<
  TCommand,
  TResult,
> implements AsyncCommandService<TCommand, TResult> {
  private readonly entries = new Map<string, CacheEntry<TResult>>();

  constructor(
    private readonly decorate: AsyncCommandService<TCommand, TResult>,
    private readonly clock: IClock,
    private readonly policy: CachePolicy<TCommand, TResult>,
  ) {}

  async execute(command: TCommand): Promise<Either<Error, TResult>> {
    const key = this.policy.keyOf(command);
    const cached = this.entries.get(key);
    if (
      cached !== undefined &&
      this.clock.now() - cached.storedAt < this.policy.ttlMs
    )
      return cached.result;

    this.entries.delete(key);
    const result = await this.decorate.execute(command);
    if (result.isRight() && this.policy.shouldCache(result.value))
      this.entries.set(key, { result, storedAt: this.clock.now() });
    return result;
  }

  clear(): void {
    this.entries.clear();
  }
}
