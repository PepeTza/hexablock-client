import type { AsyncCommandService } from '@application/use-cases/use-case';

import { ScriptedAsyncCommandService } from '../fakes/scripted-command-service';

/** How a use case breaks: it answers with an error, or it throws. */
export type UseCaseFailure = 'returns-an-error' | 'throws';

/** A use case that breaks as `failure` says, whatever it is asked. */
export function aFailingUseCase<TCommand, TResult>(
  failure: UseCaseFailure,
): AsyncCommandService<TCommand, TResult> {
  const error = new Error('the use case broke');
  return new ScriptedAsyncCommandService<TCommand, TResult>(
    failure === 'throws'
      ? { kind: 'throws', thrown: error }
      : { kind: 'fails', error },
  );
}
