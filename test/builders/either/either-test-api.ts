import { Either } from '@application/common/either';

type Side = 'left' | 'right';

/**
 * Testing API: `Either`. `given` says which side it holds (an error message or
 * a number); `when` transforms or folds it; `then` checks the side and value
 * of what came out, and whether the transforming function ran.
 */
export class EitherTestAPI {
  private side: Side = 'right';
  private errorMessage = '';
  private value = 0;
  private either: Either<Error, number | string> = Either.right(0);
  private folded: string | undefined;
  private functionRan = false;

  givenALeftWithTheError(message: string): this {
    this.side = 'left';
    this.errorMessage = message;
    return this;
  }

  givenARightWithTheValue(value: number): this {
    this.side = 'right';
    this.value = value;
    return this;
  }

  whenItIsBuilt(): this {
    this.either = this.build();
    return this;
  }

  whenItIsMappedToTheDouble(): this {
    this.either = this.build().map((value) => {
      this.functionRan = true;
      return value * 2;
    });
    return this;
  }

  whenItIsFlatMappedToARightWithTheText(prefix: string): this {
    this.either = this.build().flatMap((value) => {
      this.functionRan = true;
      return Either.right<string, Error>(`${prefix}${value}`);
    });
    return this;
  }

  whenItIsFlatMappedToALeftWithTheError(message: string): this {
    this.either = this.build().flatMap(() => {
      this.functionRan = true;
      return Either.left<Error, string>(new Error(message));
    });
    return this;
  }

  whenItsLeftSideIsMappedWithThePrefix(prefix: string): this {
    this.either = this.build().mapLeft((error) => {
      this.functionRan = true;
      return new Error(`${prefix}${error.message}`);
    });
    return this;
  }

  whenItIsFolded(): this {
    this.folded = this.build().fold(
      (error) => `left:${error.message}`,
      (value) => `right:${value}`,
    );
    return this;
  }

  thenItIsALeftWithTheError(message: string): this {
    expect(this.either.isLeft()).toBe(true);
    expect(this.either.isRight()).toBe(false);
    expect(
      this.either.fold(
        (error) => error.message,
        () => null,
      ),
    ).toBe(message);
    return this;
  }

  thenItIsARightWithTheValue(value: number | string): this {
    expect(this.either.isRight()).toBe(true);
    expect(this.either.isLeft()).toBe(false);
    expect(
      this.either.fold(
        () => null,
        (right) => right,
      ),
    ).toBe(value);
    return this;
  }

  thenTheFunctionDidNotRun(): this {
    expect(this.functionRan).toBe(false);
    return this;
  }

  thenTheFoldTook(branch: string): this {
    expect(this.folded).toBe(branch);
    return this;
  }

  private build(): Either<Error, number> {
    return this.side === 'left'
      ? Either.left<Error, number>(new RangeError(this.errorMessage))
      : Either.right<number, Error>(this.value);
  }
}
