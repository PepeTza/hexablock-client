import { Either } from '@application/common/either';
import type { FinishGameOutput } from '@application/use-cases/finish-game';
import type { AsyncCommandService } from '@application/use-cases/use-case';
import {
  FinishGameOnce,
  unsavedFinishOutput,
} from '@adapters/presentation/game-session/finish-game-once';
import type { FinishedGameSummary } from '@domain/progress/progress-model';

import { FinishedGameMother } from '../finish-game/finished-game-mother';

type FinishAttemptOutcome = 'left' | 'reject' | 'save-failed' | 'saved';

class ScriptedFinishService implements AsyncCommandService<
  FinishedGameSummary,
  FinishGameOutput
> {
  calls = 0;

  constructor(private readonly outcomes: FinishAttemptOutcome[]) {}

  execute(
    summary: FinishedGameSummary,
  ): Promise<Either<Error, FinishGameOutput>> {
    this.calls += 1;
    const next = this.outcomes.shift() ?? 'saved';
    if (next === 'left') {
      return Promise.resolve(Either.left(new Error('database is locked')));
    }
    if (next === 'reject') {
      return Promise.reject(new Error('unexpected failure'));
    }
    return Promise.resolve(
      Either.right({
        score: summary.score,
        seed: summary.seed,
        reason: summary.reason,
        isNewRecord: next === 'saved',
        stars: null,
        unlockedLevelId: null,
        saveFailed: next === 'save-failed',
      }),
    );
  }
}

/**
 * Testing API: retryable single-execution wrapper `FinishGameOnce` and fallback
 * `unsavedFinishOutput` used by every game presenter (CU-07 A3).
 */
export class FinishGameOnceTestAPI {
  private readonly summary = FinishedGameMother.aFinishedGame({
    score: 240,
    seed: 77,
  });
  private readonly outcomes: FinishAttemptOutcome[] = [];
  private service: ScriptedFinishService | null = null;
  private runner: FinishGameOnce | null = null;
  private lastOutcome: Either<Error, FinishGameOutput> | null = null;
  private fallback: FinishGameOutput | null = null;

  givenOutcomes(...outcomes: FinishAttemptOutcome[]): this {
    this.outcomes.push(...outcomes);
    return this;
  }

  async whenFinishing(): Promise<this> {
    this.ensureRunner();
    if (this.runner === null) return this;
    try {
      this.lastOutcome = await this.runner.execute(this.summary);
    } catch {
      this.lastOutcome = null;
    }
    return this;
  }

  whenBuildingUnsavedResult(): this {
    this.fallback = unsavedFinishOutput(this.summary);
    return this;
  }

  thenAttemptsWere(expected: number): this {
    expect(this.service?.calls).toBe(expected);
    return this;
  }

  thenLastResultIsSaved(): this {
    expect(this.lastOutcome?.isRight()).toBe(true);
    if (this.lastOutcome?.isRight()) {
      expect(this.lastOutcome.value.saveFailed).toBe(false);
    }
    return this;
  }

  thenTheFallbackMatchesThePlayedGame(): this {
    expect(this.fallback).toEqual({
      score: 240,
      seed: 77,
      reason: 'defeat',
      isNewRecord: false,
      stars: null,
      unlockedLevelId: null,
      saveFailed: true,
    });
    return this;
  }

  private ensureRunner(): void {
    if (this.runner !== null) return;
    this.service = new ScriptedFinishService([...this.outcomes]);
    this.runner = new FinishGameOnce(this.service);
  }
}
