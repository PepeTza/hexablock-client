import { Either } from '@application/common/either';
import type { AsyncCommandService } from '@application/use-cases/use-case';

/** Fake: a use case that keeps the commands it ran and answers `ok:<command>`. */
export class RecordingCommandService implements AsyncCommandService<
  string,
  string
> {
  private readonly ran: string[] = [];

  execute(command: string): Promise<Either<Error, string>> {
    this.ran.push(command);
    return Promise.resolve(Either.right(`ok:${command}`));
  }

  commandsRun(): readonly string[] {
    return [...this.ran];
  }
}
