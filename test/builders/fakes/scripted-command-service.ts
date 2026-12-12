import { Either } from '@application/common/either';
import type {
  AsyncCommandService,
  CommandService,
} from '@application/use-cases/use-case';

import type { FakeClock } from './fake-clock';

/** What the wrapped service does when it runs. */
export type Script<TResult> =
  | { readonly kind: 'returns'; readonly value: TResult }
  | { readonly kind: 'fails'; readonly message: string }
  | { readonly kind: 'throws'; readonly thrown: unknown };

/** How long a run takes: it moves the clock forward, if the test gave one. */
export interface RunTime {
  readonly clock: FakeClock;
  readonly takesMs: number;
}

function play<TResult>(
  script: Script<TResult>,
  time: RunTime | undefined,
): Either<Error, TResult> {
  time?.clock.advance(time.takesMs);
  if (script.kind === 'throws') {
    throw script.thrown;
  }
  if (script.kind === 'fails') {
    return Either.left(new Error(script.message));
  }
  return Either.right(script.value);
}

/** Fake: a synchronous service that follows its script. */
export class ScriptedCommandService<
  TCommand,
  TResult,
> implements CommandService<TCommand, TResult> {
  constructor(
    private readonly script: Script<TResult>,
    private readonly time?: RunTime,
  ) {}

  execute(): Either<Error, TResult> {
    return play(this.script, this.time);
  }
}

/** Fake: an asynchronous service that follows its script; a throw becomes a rejection. */
export class ScriptedAsyncCommandService<
  TCommand,
  TResult,
> implements AsyncCommandService<TCommand, TResult> {
  constructor(
    private readonly script: Script<TResult>,
    private readonly time?: RunTime,
  ) {}

  async execute(): Promise<Either<Error, TResult>> {
    await Promise.resolve();
    return play(this.script, this.time);
  }
}
