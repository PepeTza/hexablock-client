import type { Either } from '@application/common/either';
import { AsyncCoalescingCommandServiceDecorator } from '@application/aspects/coalescing-decorator';

import { GatedCommandService } from './gated-command-service';

/** More passes than any correct run needs: a guard against a run that never settles. */
const MAX_RELEASES = 10;

/**
 * Testing API: the coalescing aspect. `given` records an earlier run that
 * already finished and how many calls arrive while the next run is going;
 * `when` makes the calls and releases runs until every caller has its answer;
 * `then` checks how many runs there were and what each caller got.
 */
export class CoalescingTestAPI {
  private finishedRunsBefore = 0;
  private callsDuringTheRun = 0;
  private useCase = new GatedCommandService();
  private answers: readonly Either<Error, number>[] = [];
  private runsAtEachMoment: readonly number[] = [];

  givenARunAlreadyFinished(): this {
    this.finishedRunsBefore = 1;
    return this;
  }

  givenMoreCallsArriveDuringTheRun(calls: number): this {
    this.callsDuringTheRun = calls;
    return this;
  }

  async whenTheUseCaseIsCalled(): Promise<this> {
    this.useCase = new GatedCommandService();
    const coalescing = new AsyncCoalescingCommandServiceDecorator(this.useCase);
    for (let run = 0; run < this.finishedRunsBefore; run++) {
      await this.settle([coalescing.execute()]);
    }
    const calls = [coalescing.execute()];
    for (let call = 0; call < this.callsDuringTheRun; call++) {
      calls.push(coalescing.execute());
    }
    this.answers = await this.settle(calls);
    return this;
  }

  /**
   * One run, then one late call `turns` microtasks after the last pass was
   * released, for every `turns` up to `moments` (#330): whatever the moment,
   * the late call must still cause a pass of its own.
   */
  async whenALateCallArrivesAtEachMomentAfterTheLastPass(
    moments: number,
  ): Promise<this> {
    const runs: number[] = [];
    for (let turns = 0; turns <= moments; turns++) {
      this.useCase = new GatedCommandService();
      const coalescing = new AsyncCoalescingCommandServiceDecorator(
        this.useCase,
      );
      const first = coalescing.execute();
      await this.useCase.releaseTheWaitingRunAtOnce();
      for (let turn = 0; turn < turns; turn++) await Promise.resolve();
      const late = coalescing.execute();
      await this.settle([first, late]);
      runs.push(this.useCase.runCount());
    }
    this.runsAtEachMoment = runs;
    return this;
  }

  thenTheUseCaseRanTimesAtEveryMoment(times: number): this {
    expect(this.runsAtEachMoment).toEqual(
      this.runsAtEachMoment.map(() => times),
    );
    return this;
  }

  thenTheUseCaseRanTimes(times: number): this {
    expect(this.useCase.runCount()).toBe(times);
    return this;
  }

  thenEveryCallerGetsTheAnswerOfRun(run: number): this {
    expect(
      this.answers.map((answer) =>
        answer.fold(
          () => null,
          (value) => value,
        ),
      ),
    ).toEqual(this.answers.map(() => run));
    return this;
  }

  private async settle(
    calls: readonly Promise<Either<Error, number>>[],
  ): Promise<readonly Either<Error, number>[]> {
    let settled = false;
    const all = Promise.all(calls).then((answers) => {
      settled = true;
      return answers;
    });
    for (let release = 0; release < MAX_RELEASES && !settled; release++) {
      await this.useCase.releaseTheWaitingRun();
    }
    if (!settled) throw new Error('CoalescingTestAPI: a call never settled');
    return all;
  }
}
