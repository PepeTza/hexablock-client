import type { Either } from '@application/common/either';
import type {
  LevelDraft,
  LevelPublishError,
} from '@application/ports/level-publisher';
import { CreateLevelUseCase } from '@application/use-cases/create-level';
import type { LevelDefinition } from '@domain/content/level-definition';
import type {
  ILevelValidationError,
  ILevelValidator,
} from '@domain/content/level-validator';
import type { GameId } from '@domain/progress/player-progress';

import { RecordingLevelPublisher } from './recording-level-publisher';

/** The only game with a validator here: Hexa Sort, as in the admin panel. */
const VALIDATED_GAME: GameId = 'hexa-sort';

/** What the admin sends: a Hexa Sort spec with a goal count. */
const DRAFT: LevelDraft = {
  gameId: VALIDATED_GAME,
  schemaVersion: 1,
  spec: { goals: 5 },
  seedConfig: { mode: 'random' },
};

/** What the server answers when it accepts `DRAFT`. */
const CREATED: LevelDefinition = {
  id: 'cf95158c-42cc-4be6-85b4-6bc7a20dea2a',
  gameId: VALIDATED_GAME,
  order: 5,
  schemaVersion: 1,
  publishedAt: '2026-12-02T07:24:46.473Z',
  spec: DRAFT.spec,
};

/** Why the validator below refuses a spec whose goal count is not positive. */
const GOALS_ERROR: ILevelValidationError = {
  field: 'spec.goals',
  message: 'Expected 1 to 99',
};

/**
 * Testing API: the admin publishes a level (CU-17, D-16). `given` records the
 * goal count, the level's game, what the validator says and what the server
 * answers; `when` builds the validator, the publisher fake and
 * `CreateLevelUseCase`, and publishes; `then` checks what the server received
 * and what the admin gets back.
 */
export class CreateLevelTestAPI {
  private goals = 5;
  private gameId: GameId = VALIDATED_GAME;
  private explainsRefusals = true;
  private serverRejection: string | null = null;
  private publisher: RecordingLevelPublisher | undefined;
  private outcome: Either<LevelPublishError, LevelDefinition> | undefined;

  /** Names the starting condition: the default draft passes the validator. */
  givenAValidLevel(): this {
    return this;
  }

  givenTheLevelHasNoGoals(): this {
    this.goals = 0;
    return this;
  }

  givenALevelOf(gameId: GameId): this {
    this.gameId = gameId;
    return this;
  }

  givenTheValidatorGivesNoReason(): this {
    this.explainsRefusals = false;
    return this;
  }

  givenTheServerRejectsItWith(message: string): this {
    this.serverRejection = message;
    return this;
  }

  async whenTheAdminPublishes(): Promise<this> {
    this.publisher = new RecordingLevelPublisher(CREATED, this.serverRejection);
    const validators = new Map([[VALIDATED_GAME, this.validator()]]);
    const useCase = new CreateLevelUseCase(validators, this.publisher);
    this.outcome = await useCase.execute(this.draft());
    return this;
  }

  thenTheServerReceivedTheLevel(): this {
    expect(this.thePublisher().received()).toEqual([this.draft()]);
    return this;
  }

  thenTheCreatedLevelIsReturned(): this {
    const created = this.theOutcome().fold(
      () => null,
      (level) => level,
    );
    expect(created).toEqual(CREATED);
    return this;
  }

  thenNothingIsSent(): this {
    expect(this.thePublisher().received()).toEqual([]);
    return this;
  }

  thenItIsRefusedWith(message: string): this {
    const error = this.theOutcome().fold(
      (refusal) => refusal,
      () => null,
    );
    expect({ code: error?.code, message: error?.message }).toEqual({
      code: 'invalid-level',
      message,
    });
    return this;
  }

  private draft(): LevelDraft {
    return { ...DRAFT, gameId: this.gameId, spec: { goals: this.goals } };
  }

  /** Accepts a spec only when its goal count is positive, like a real rule. */
  private validator(): ILevelValidator {
    const errors = this.explainsRefusals ? [GOALS_ERROR] : [];
    return {
      validate: ({ spec }) =>
        typeof spec.goals === 'number' && spec.goals > 0
          ? { valid: true }
          : { valid: false, errors },
    };
  }

  private thePublisher(): RecordingLevelPublisher {
    if (this.publisher === undefined) {
      throw new Error('CreateLevelTestAPI: call whenTheAdminPublishes()');
    }
    return this.publisher;
  }

  private theOutcome(): Either<LevelPublishError, LevelDefinition> {
    if (this.outcome === undefined) {
      throw new Error('CreateLevelTestAPI: call whenTheAdminPublishes()');
    }
    return this.outcome;
  }
}
