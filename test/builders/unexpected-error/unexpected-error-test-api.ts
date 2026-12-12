import { UnexpectedError } from '@application/common/unexpected-error';

/**
 * Testing API: `UnexpectedError`. `given` says what failed (an error or a
 * plain value); `when` wraps it; `then` checks the wrapper keeps it as its
 * cause and turns it into a readable message.
 */
export class UnexpectedErrorTestAPI {
  private failure: unknown = new Error('failure');
  private wrapped: UnexpectedError | undefined;

  givenTheFailureIsATypeError(message: string): this {
    this.failure = new TypeError(message);
    return this;
  }

  givenTheFailureIsTheValue(text: string): this {
    this.failure = text;
    return this;
  }

  whenItIsWrapped(): this {
    this.wrapped = new UnexpectedError(this.failure);
    return this;
  }

  thenItIsAnUnexpectedError(): this {
    expect(this.wrapped).toBeInstanceOf(Error);
    expect(this.wrapped?.name).toBe('UnexpectedError');
    return this;
  }

  thenTheCauseIsTheOriginalFailure(): this {
    expect(this.wrapped?.cause).toBe(this.failure);
    return this;
  }

  thenTheMessageIs(message: string): this {
    expect(this.wrapped?.message).toBe(message);
    return this;
  }
}
