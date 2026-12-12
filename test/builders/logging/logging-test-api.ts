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

type ServiceEnd = 'succeeds' | 'answers-with-a-token' | 'fails' | 'throws';
type Description = 'none' | 'move-and-status' | 'status-only';

const A_MOVE: LoggedCommand = { gameId: 'hexa-lines', move: 'place-a' };
const A_PASSWORD = 'hunter2';
const A_TOKEN = 'tok-123';

const DESCRIPTIONS: Readonly<
  Record<
    Description,
    CommandLogDescription<LoggedCommand, LoggedResult> | undefined
  >
> = {
  none: undefined,
  'move-and-status': {
    input: (command) => ({ gameId: command.gameId, move: command.move }),
    output: (result) => ({ status: result.status }),
  },
  'status-only': {
    output: (result) => ({ status: result.status }),
  },
};

/**
 * Testing API: the logging aspect. `given` records how the wrapped service
 * ends and how long it takes, which moves arrive, whether they carry a
 * password and what the decorator describes; `when` builds the service and
 * runs every move through one sync or async decorator; `then` checks what the
 * caller got and what was logged.
 */
export class LoggingTestAPI {
  private serviceEnd: ServiceEnd = 'succeeds';
  private failureMessage = '';
  private takesMs = 0;
  private moves: readonly LoggedCommand[] = [A_MOVE];
  private withPassword = false;
  private description: Description = 'none';
  private readonly logger = new RecordingLogger();
  private script: Script<LoggedResult> = {
    kind: 'returns',
    value: { status: 'playing' },
  };
  private outcomes: Either<Error, LoggedResult>[] = [];
  private thrown: unknown;

  givenTheServiceSucceeds(): this {
    this.serviceEnd = 'succeeds';
    return this;
  }

  givenTheServiceAnswersWithAToken(): this {
    this.serviceEnd = 'answers-with-a-token';
    return this;
  }

  givenTheServiceFails(message: string): this {
    this.serviceEnd = 'fails';
    this.failureMessage = message;
    return this;
  }

  givenTheServiceThrows(message: string): this {
    this.serviceEnd = 'throws';
    this.failureMessage = message;
    return this;
  }

  givenTheServiceTakesMs(ms: number): this {
    this.takesMs = ms;
    return this;
  }

  givenTheCommandHasAPassword(): this {
    this.withPassword = true;
    return this;
  }

  givenTheMoves(...moves: readonly LoggedCommand[]): this {
    this.moves = moves;
    return this;
  }

  givenTheDecoratorDescribesTheMoveAndTheStatus(): this {
    this.description = 'move-and-status';
    return this;
  }

  givenTheDecoratorDescribesOnlyTheStatus(): this {
    this.description = 'status-only';
    return this;
  }

  async whenItRunsAs(mode: RunMode): Promise<this> {
    this.script = this.scriptOfTheService();
    const time = { clock: new FakeClock(), takesMs: this.takesMs };
    const description = DESCRIPTIONS[this.description];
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
            description,
          )
        : new AsyncLoggingCommandServiceDecorator(
            USE_CASE_NAME,
            new ScriptedAsyncCommandService<LoggedCommand, LoggedResult>(
              this.script,
              time,
            ),
            this.logger,
            time.clock,
            description,
          );
    try {
      for (const move of this.moves) {
        const command = this.withPassword
          ? { ...move, password: A_PASSWORD }
          : move;
        this.outcomes.push(await decorated.execute(command));
      }
    } catch (error) {
      this.thrown = error;
    }
    return this;
  }

  thenTheResultIsUnchanged(): this {
    const script = this.script;
    if (script.kind !== 'returns') {
      throw new Error('LoggingTestAPI: the service did not succeed');
    }
    expect(
      this.outcomes.map((outcome) => outcome.isRight() && outcome.value),
    ).toEqual(this.moves.map(() => script.value));
    return this;
  }

  thenTheFailureReachesTheCaller(): this {
    const script = this.script;
    if (script.kind !== 'fails') {
      throw new Error('LoggingTestAPI: the service did not fail');
    }
    expect(this.outcomes).toHaveLength(1);
    expect(this.outcomes[0]?.isLeft()).toBe(true);
    expect(this.outcomes[0]?.value).toBe(script.error);
    return this;
  }

  thenTheThrownErrorReachesTheCaller(): this {
    const script = this.script;
    if (script.kind !== 'throws') {
      throw new Error('LoggingTestAPI: the service did not throw');
    }
    expect(this.thrown).toBe(script.thrown);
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

  private scriptOfTheService(): Script<LoggedResult> {
    switch (this.serviceEnd) {
      case 'succeeds':
        return { kind: 'returns', value: { status: 'playing' } };
      case 'answers-with-a-token':
        return {
          kind: 'returns',
          value: { status: 'logged-in', token: A_TOKEN },
        };
      case 'fails':
        return { kind: 'fails', error: new Error(this.failureMessage) };
      case 'throws':
        return { kind: 'throws', thrown: new Error(this.failureMessage) };
    }
  }
}
