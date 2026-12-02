import { Either } from '@application/common/either';
import {
  LevelPublishError,
  type ILevelPublisher,
  type LevelDraft,
} from '@application/ports/level-publisher';
import { CreateLevelUseCase } from '@application/use-cases/create-level';
import type { LevelDefinition } from '@domain/content/level-definition';
import type { ILevelValidator } from '@domain/content/level-validator';
import type { GameId } from '@domain/progress/player-progress';

/** A Sort spec the fake validator below accepts. */
const SPEC = { goals: 5 };

const DRAFT: LevelDraft = {
  gameId: 'hexa-sort',
  schemaVersion: 1,
  spec: SPEC,
  seedConfig: { mode: 'random' },
};

/** What the server answers when it accepts `DRAFT`. */
const CREATED: LevelDefinition = {
  id: 'cf95158c-42cc-4be6-85b4-6bc7a20dea2a',
  gameId: 'hexa-sort',
  order: 5,
  schemaVersion: 1,
  publishedAt: '2026-12-02T07:24:46.473Z',
  spec: SPEC,
};

/** Accepts a spec only when its `goals` is positive, like a real rule. */
const GOALS_VALIDATOR: ILevelValidator = {
  validate: ({ spec }) =>
    typeof spec.goals === 'number' && spec.goals > 0
      ? { valid: true }
      : {
          valid: false,
          errors: [{ field: 'spec.goals', message: 'Expected 1 to 99' }],
        },
};

/** Fake of the publisher port: records each draft and answers as told. */
class FakeLevelPublisher implements ILevelPublisher {
  readonly published: LevelDraft[] = [];
  answer: Either<LevelPublishError, LevelDefinition> = Either.right(CREATED);

  publish(draft: LevelDraft) {
    this.published.push(draft);
    return Promise.resolve(this.answer);
  }
}

/** Testing API for CU-17: validate a level, then publish it (D-16). */
export class CreateLevelTestBuilder {
  private readonly publisher = new FakeLevelPublisher();
  private readonly validators = new Map<GameId, ILevelValidator>([
    ['hexa-sort', GOALS_VALIDATOR],
  ]);
  private draft: LevelDraft = DRAFT;
  private outcome: Either<LevelPublishError, LevelDefinition> | null = null;

  givenAnInvalidSpec(): this {
    this.draft = { ...DRAFT, spec: { goals: 0 } };
    return this;
  }

  givenALevelOf(gameId: GameId): this {
    this.draft = { ...DRAFT, gameId };
    return this;
  }

  givenTheServerRejectsIt(message: string): this {
    this.publisher.answer = Either.left(
      new LevelPublishError('invalid-level', message),
    );
    return this;
  }

  async whenTheAdminPublishes(): Promise<this> {
    const useCase = new CreateLevelUseCase(this.validators, this.publisher);
    this.outcome = await useCase.execute(this.draft);
    return this;
  }

  thenTheServerReceivedTheDraft(): void {
    expect(this.publisher.published).toEqual([DRAFT]);
  }

  thenTheCreatedLevelIsReturned(): void {
    expect(this.outcome?.isRight() && this.outcome.value).toEqual(CREATED);
  }

  thenNothingWasSent(): void {
    expect(this.publisher.published).toEqual([]);
  }

  thenItFailsWith(code: LevelPublishError['code'], message: string): void {
    const error = this.outcome?.isLeft() ? this.outcome.value : null;
    expect({ code: error?.code, message: error?.message }).toEqual({
      code,
      message,
    });
  }
}
