import { Either } from '@application/common/either';
import type {
  AsyncCommandService,
  CommandService,
} from '@application/use-cases/use-case';

/** What the wrapped service does when it runs. */
export type Script =
  | { readonly kind: 'returns'; readonly value: number }
  | { readonly kind: 'throws'; readonly thrown: unknown };

function play(script: Script): Either<Error, number> {
  if (script.kind === 'throws') {
    throw script.thrown;
  }
  return Either.right(script.value);
}

/** Fake: a synchronous service that follows its script. */
export class ScriptedCommandService implements CommandService<string, number> {
  constructor(private readonly script: Script) {}

  execute(): Either<Error, number> {
    return play(this.script);
  }
}

/** Fake: an asynchronous service that follows its script; a throw becomes a rejection. */
export class ScriptedAsyncCommandService implements AsyncCommandService<
  string,
  number
> {
  constructor(private readonly script: Script) {}

  async execute(): Promise<Either<Error, number>> {
    await Promise.resolve();
    return play(this.script);
  }
}
