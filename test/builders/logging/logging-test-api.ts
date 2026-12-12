import type { Either } from '@application/common/either';
import type { LogContext } from '@application/ports/logger';
import {
  AsyncLoggingCommandServiceDecorator,
  type CommandLogDescription,
  LoggingCommandServiceDecorator,
} from '@application/aspects/logging-use-case-decorator';

import { FakeClock } from '../fakes/fake-clock';
import { RecordingLogger } from '../fakes/recording-logger';
import {
  type Script,
  ScriptedAsyncCommandService,
  ScriptedCommandService,
} from '../fakes/scripted-command-service';

export type RunMode = 'sync' | 'async';

/** The name the decorator logs the use case under. */
export const USE_CASE_NAME = 'PlayUseCase';

export interface LoggedCommand {
  readonly gameId: string;
  readonly move: string;
  readonly password?: string;
}

export interface LoggedResult {
  readonly status: string;
  readonly token?: string;
}

const A_MOVE: LoggedCommand = { gameId: 'hexa-lines', move: 'place-a' };
const A_PASSWORD = 'hunter2';
const A_TOKEN = 'tok-123';

/** Logs the move of the command and the status of the result, nothing else. */
const DESCRIPTION: CommandLogDescription<LoggedCommand, LoggedResult> = {
  input: (command) => ({ gameId: command.gameId, move: command.move }),
  output: (result) => ({ status: result.status }),
};

/**
 * Testing API: the logging aspect. `given` scripts what the wrapped service
 * does and how long it takes, which commands arrive and whether the decorator
 * has a description; `when` runs every command through one sync or async
 * decorator; `then` checks what the caller got and what was logged.
 */
export class LoggingTestAPI {
  private script: Script<LoggedResult> = {
    kind: 'returns',
    value: { status: 'playing' },
  };
  private takesMs = 0;
  private commands: readonly LoggedCommand[] = [A_MOVE];
  private description:
    CommandLogDescription<LoggedCommand, LoggedResult> | undefined;
  private readonly logger = new RecordingLogger();
  private outcomes: Either<Error, LoggedResult>[] = [];
  private thrown: unknown;

  givenTheServiceSucceeds(): this {
    this.script = { kind: 'returns', value: { status: 'playing' } };
    return this;
  }

  givenTheServiceAnswersWithAToken(): this {
    this.script = {
      kind: 'returns',
      value: { status: 'logged-in', token: A_TOKEN },
    };
    return this;
  }

  givenTheServiceFails(message: string): this {
    this.script = { kind: 'fails', message };
    return this;
  }

  givenTheServiceThrows(message: string): this {
    this.script = { kind: 'throws', thrown: new Error(message) };
    return this;
  }

  givenTheServiceTakesMs(ms: number): this {
    this.takesMs = ms;
    return this;
  }

  givenTheCommandHasAPassword(): this {
    this.commands = [{ ...A_MOVE, password: A_PASSWORD }];
    return this;
  }

  givenTheMoves(...moves: readonly LoggedCommand[]): this {
    this.commands = moves;
    return this;
  }

  givenTheDecoratorDescribesTheMoveAndTheStatus(): this {
    this.description = DESCRIPTION;
    return this;
  }

  async whenItRunsAs(mode: RunMode): Promise<this> {
    const time = { clock: new FakeClock(), takesMs: this.takesMs };
    const decorated =
      mode === 'sync'
        ? new LoggingCommandServiceDecorator(
            USE_CASE_NAME,
            new ScriptedCommandService<LoggedCommand, LoggedResult>(
              this.script,
              time,
            ),
            this.logger,
            time.clock,
            this.description,
          )
        : new AsyncLoggingCommandServiceDecorator(
            USE_CASE_NAME,
            new ScriptedAsyncCommandService<LoggedCommand, LoggedResult>(
              this.script,
              time,
            ),
            this.logger,
            time.clock,
            this.description,
          );
    try {
      for (const command of this.commands) {
        this.outcomes.push(await decorated.execute(command));
      }
    } catch (error) {
      this.thrown = error;
    }
    return this;
  }

  thenTheResultIsUnchanged(): this {
    if (this.script.kind !== 'returns') {
      throw new Error('LoggingTestAPI: the service did not succeed');
    }
    const value = this.script.value;
    expect(
      this.outcomes.map((outcome) => outcome.isRight() && outcome.value),
    ).toEqual(this.commands.map(() => value));
    return this;
  }

  thenTheFailureReachesTheCaller(message: string): this {
    expect(
      this.outcomes.map((outcome) =>
        outcome.fold(
          (error) => error.message,
          () => null,
        ),
      ),
    ).toEqual([message]);
    return this;
  }

  thenTheThrownErrorReachesTheCaller(message: string): this {
    expect(this.thrown).toBeInstanceOf(Error);
    expect(this.thrown).toHaveProperty('message', message);
    return this;
  }

  thenItLoggedSuccessesWith(...contexts: readonly LogContext[]): this {
    expect(this.logger.entries()).toEqual(
      contexts.map((context) => ({
        level: 'info',
        message: `${USE_CASE_NAME} executed`,
        context: { useCase: USE_CASE_NAME, ...context },
      })),
    );
    return this;
  }

  thenItLoggedAFailureWith(context: LogContext): this {
    expect(this.logger.entries()).toEqual([
      {
        level: 'error',
        message: `${USE_CASE_NAME} failed`,
        context: { useCase: USE_CASE_NAME, ...context },
      },
    ]);
    return this;
  }

  thenTheLogsKeepNoTraceOfThePasswordOrTheToken(): this {
    const logged = JSON.stringify(this.logger.entries());
    expect(this.logger.entries()).not.toHaveLength(0);
    expect(logged).not.toContain(A_PASSWORD);
    expect(logged).not.toContain('password');
    expect(logged).not.toContain(A_TOKEN);
    return this;
  }
}
