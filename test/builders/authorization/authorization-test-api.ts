import type { Either } from '@application/common/either';
import { AsyncAuthorizationCommandServiceDecorator } from '@application/aspects/authorization-decorator';

import { FixedSessionProvider } from '../fakes/fixed-session-provider';
import { RecordingCommandService } from './recording-command-service';

/**
 * Testing API: the authorization aspect. `given` says whether the player has
 * a session; `when` asks the guarded use case to run a command; `then` checks
 * whether the use case ran and what the caller received.
 */
export class AuthorizationTestAPI {
  private hasSession = false;
  private command = '';
  private readonly useCase = new RecordingCommandService();
  private outcome: Either<Error, string> | undefined;

  givenThereIsNoSession(): this {
    this.hasSession = false;
    return this;
  }

  givenAnActiveSession(): this {
    this.hasSession = true;
    return this;
  }

  async whenTheUseCaseIsRequestedFor(command: string): Promise<this> {
    this.command = command;
    const sessions = new FixedSessionProvider();
    sessions.setActive(this.hasSession);
    this.outcome = await new AsyncAuthorizationCommandServiceDecorator(
      this.useCase,
      sessions,
      (denied) => `denied:${denied}`,
    ).execute(command);
    return this;
  }

  thenTheUseCaseDidNotRun(): this {
    expect(this.useCase.commandsRun()).toEqual([]);
    return this;
  }

  thenTheUseCaseRanTheCommand(): this {
    expect(this.useCase.commandsRun()).toEqual([this.command]);
    return this;
  }

  thenTheCallerGetsTheDeniedAnswer(): this {
    expect(this.answer()).toBe(`denied:${this.command}`);
    return this;
  }

  thenTheCallerGetsTheUseCaseAnswer(): this {
    expect(this.answer()).toBe(`ok:${this.command}`);
    return this;
  }

  private answer(): string | null | undefined {
    return this.outcome?.fold(
      () => null,
      (value) => value,
    );
  }
}
