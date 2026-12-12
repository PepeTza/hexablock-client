import type { Either } from '@application/common/either';
import { LoadLevelUseCase } from '@application/use-cases/load-level';
import { LevelBuilder } from '@domain/content/level-builder';
import type { LevelDefinition } from '@domain/content/level-definition';

import { InMemoryLevelRepository } from '../fakes/in-memory-level-repository';
import { LevelDataMother } from '../level-builder/level-data-mother';

/**
 * Testing API: loading the whole level about to start (CU-01 step 3).
 * `given` records which levels the phone has; `when` stores them, built from
 * `LevelDataMother`, in the repository fake and loads one with
 * `LoadLevelUseCase`; `then` checks the level returned.
 */
export class LoadLevelTestAPI {
  private readonly levelIds: string[] = [];
  private outcome: Either<Error, LevelDefinition | undefined> | undefined;

  givenThePhoneHasTheLevels(...levelIds: string[]): this {
    this.levelIds.push(...levelIds);
    return this;
  }

  async whenTheLevelIsLoaded(levelId: string): Promise<this> {
    const levels = new InMemoryLevelRepository<LevelDefinition>();
    this.levelIds.forEach((id) => levels.add(levelOf(id)));
    this.outcome = await new LoadLevelUseCase(levels).execute({
      gameId: levelOf(levelId).gameId,
      levelId,
    });
    return this;
  }

  thenTheWholeLevelIsReturned(levelId: string): this {
    expect(this.loaded()).toEqual(levelOf(levelId));
    return this;
  }

  thenNoLevelIsReturned(): this {
    expect(this.loaded()).toBeUndefined();
    return this;
  }

  private loaded(): LevelDefinition | undefined {
    if (this.outcome === undefined) {
      throw new Error('LoadLevelTestAPI: call whenTheLevelIsLoaded()');
    }
    return this.outcome.fold(
      (error) => {
        throw error;
      },
      (level) => level,
    );
  }
}

/** The same Hexa Fit level, spec included, for the same id every time. */
function levelOf(id: string): LevelDefinition {
  return LevelBuilder.fromData(
    LevelDataMother.aLevelData({ id, spec: { example: [{ value: id }] } }),
  );
}
