import { AsyncCoalescingCommandServiceDecorator } from '@application/aspects/coalescing-decorator';
import { Either } from '@application/common/either';
import type { AsyncCommandService } from '@application/use-cases/use-case';

/** Counts runs; each run waits until the test releases it. */
class GatedService implements AsyncCommandService<void, number> {
  runs = 0;
  private gates: (() => void)[] = [];

  execute(): Promise<Either<Error, number>> {
    this.runs += 1;
    const run = this.runs;
    return new Promise((resolve) => {
      this.gates.push(() => resolve(Either.right(run)));
    });
  }

  /** Lets the oldest waiting run finish, once it has started. */
  async releaseNext(): Promise<void> {
    for (let turn = 0; turn < 100 && this.gates.length === 0; turn++)
      await Promise.resolve();
    const gate = this.gates.shift();
    if (gate === undefined) throw new Error('No run was waiting');
    gate();
  }
}

describe('AsyncCoalescingCommandServiceDecorator', () => {
  it('should_run_once_when_nothing_else_is_running', async () => {
    // Arrange
    const service = new GatedService();
    const coalescing = new AsyncCoalescingCommandServiceDecorator(service);

    // Act
    const running = coalescing.execute();
    await service.releaseNext();
    const result = await running;

    // Assert
    expect(service.runs).toBe(1);
    expect(result.isRight() && result.value).toBe(1);
  });

  it('should_run_one_more_pass_when_calls_arrive_during_a_run', async () => {
    // Arrange
    const service = new GatedService();
    const coalescing = new AsyncCoalescingCommandServiceDecorator(service);

    // Act: two calls arrive while the first run is still going.
    const first = coalescing.execute();
    const second = coalescing.execute();
    const third = coalescing.execute();
    await service.releaseNext();
    await service.releaseNext();
    const results = await Promise.all([first, second, third]);

    // Assert: they share the run, and one extra pass picks up their work.
    expect(service.runs).toBe(2);
    expect(results.map((r) => r.isRight() && r.value)).toEqual([2, 2, 2]);
  });

  it('should_start_a_new_run_when_called_after_one_finished', async () => {
    // Arrange
    const service = new GatedService();
    const coalescing = new AsyncCoalescingCommandServiceDecorator(service);
    const first = coalescing.execute();
    await service.releaseNext();
    await first;

    // Act
    const next = coalescing.execute();
    await service.releaseNext();
    await next;

    // Assert
    expect(service.runs).toBe(2);
  });
});
