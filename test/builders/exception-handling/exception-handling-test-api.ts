import type { Either } from '@application/common/either';
import { UnexpectedError } from '@application/common/unexpected-error';
import {
  AsyncExceptionHandlingCommandServiceDecorator,
  ExceptionHandlingCommandServiceDecorator,
} from '@application/aspects/exception-handling-decorator';

import {
  type Script,
  ScriptedAsyncCommandService,
  ScriptedCommandService,
} from '../fakes/scripted-command-service';

export type RunMode = 'sync' | 'async';

const ANY_COMMAND = 'command';

/**
 * Testing API: the exception-handling aspect. `given` scripts what the wrapped
 * service does; `when` wraps it in the sync or async decorator and runs it;
 * `then` checks the `Either` the caller receives.
 */
export class ExceptionHandlingTestAPI {
  private script: Script<number> = { kind: 'returns', value: 1 };
  private outcome: Either<Error, number> | undefined;

  givenTheServiceReturns(value: number): this {
    this.script = { kind: 'returns', value };
    return this;
  }

  givenTheServiceThrows(message: string): this {
    this.script = { kind: 'throws', thrown: new RangeError(message) };
    return this;
  }

  givenTheServiceThrowsTheValue(text: string): this {
    this.script = { kind: 'throws', thrown: text };
    return this;
  }

  async whenItRunsAs(mode: RunMode): Promise<this> {
    this.outcome =
      mode === 'sync'
        ? new ExceptionHandlingCommandServiceDecorator(
            new ScriptedCommandService<string, number>(this.script),
          ).execute(ANY_COMMAND)
        : await new AsyncExceptionHandlingCommandServiceDecorator(
            new ScriptedAsyncCommandService<string, number>(this.script),
          ).execute(ANY_COMMAND);
    return this;
  }

  thenTheResultIs(value: number): this {
    expect(this.outcome?.isRight()).toBe(true);
    expect(this.success()).toBe(value);
    return this;
  }

  thenItFailsUnexpectedly(): this {
    expect(this.failure()).toBeInstanceOf(UnexpectedError);
    return this;
  }

  thenTheCauseIsWhatWasThrown(): this {
    if (this.script.kind !== 'throws') {
      throw new Error('ExceptionHandlingTestAPI: the service did not throw');
    }
    const failure = this.failure();
    expect(failure).toBeInstanceOf(Error);
    expect(failure?.cause).toBe(this.script.thrown);
    return this;
  }

  thenTheMessageIs(message: string): this {
    expect(this.failure()?.message).toBe(message);
    return this;
  }

  private success(): number | null | undefined {
    return this.outcome?.fold(
      () => null,
      (value) => value,
    );
  }

  private failure(): Error | null | undefined {
    return this.outcome?.fold(
      (error) => error,
      () => null,
    );
  }
}
