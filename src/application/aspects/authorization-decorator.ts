import { Either } from '../common/either';
import type { ISessionProvider } from '../ports/session-provider';
import type { AsyncCommandService } from '../use-cases/use-case';

/**
 * Decorator (`<<aspect>>`, Mark Seemann Ch. 10, ADR-06, RNF-04): security
 * aspect for operations that need an account session (RN-35). Without an
 * active session the wrapped use case never runs; the caller gets the
 * injected `denied` result instead, for example "guest, invite to register"
 * (CU-14 A1). The use case does not know it is guarded.
 *
 * `denied` is injected because the aspect is generic in `TResult` and cannot
 * build one without a cast. It is a `Right`, not a `Left`: being a guest is
 * an expected outcome, and callers tell results apart by their own
 * discriminant instead of inspecting error types.
 */
export class AsyncAuthorizationCommandServiceDecorator<
  TCommand,
  TResult = void,
> implements AsyncCommandService<TCommand, TResult> {
  constructor(
    private readonly decorate: AsyncCommandService<TCommand, TResult>,
    private readonly sessions: ISessionProvider,
    private readonly denied: (command: TCommand) => TResult,
  ) {}

  async execute(command: TCommand): Promise<Either<Error, TResult>> {
    if (!(await this.sessions.hasActiveSession()))
      return Either.right(this.denied(command));
    return this.decorate.execute(command);
  }
}
