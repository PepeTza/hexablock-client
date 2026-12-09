import {
  type IVariantFactory,
  VariantFactoryRegistry,
} from '@domain/engine/game/variant-factory';
import { NO_STARS, type GameId } from '@domain/progress/player-progress';
import type {
  FinishedGameSummary,
  IProgressModel,
  ProgressEvaluation,
} from '@domain/progress/progress-model';
import { SortProgressModel } from '@domain/variants/hexa-sort/sort-progress-model';

import {
  type FinishGameOutput,
  FinishGameUseCase,
} from '@application/use-cases/finish-game';

import { FixedSessionProvider } from '../fakes/fixed-session-provider';
import { InMemoryProgressRepository } from '../fakes/in-memory-progress-repository';
import { InMemoryProgressSyncQueue } from '../fakes/in-memory-progress-sync-queue';
import { InMemoryScoreSubmissionQueue } from '../fakes/in-memory-score-submission-queue';
import { RecordingEventBus } from '../fakes/recording-event-bus';
import { RecordingLogger } from '../fakes/recording-logger';
import { PlayerProgressMother } from '../player-progress/player-progress-mother';
import {
  type FinishedGameOverrides,
  FinishedGameMother,
} from './finished-game-mother';

type GameKind =
  'aFinishedGame' | 'aQuit' | 'aLevelVictory' | 'aSortVictory' | 'aSortDefeat';

/** What the variant's progress model decides; Hexa Sort uses its real model. */
type ProgressChange =
  | { readonly kind: 'improves' }
  | { readonly kind: 'unchanged' }
  | { readonly kind: 'levelWithStars'; readonly stars: number };

const NEXT_FIT_LEVEL = 'fit-02';
const NEXT_SORT_LEVEL = 'sort-02';
const PORT_FAILURE = new Error('unavailable');

/**
 * Testing API: finishing a game (CU-07). `given` only records conditions;
 * `when` builds the finished game with the Mother, wires the fakes and runs
 * `FinishGameUseCase`; `then` holds the assertions, on the final state of the
 * fakes and on the result.
 */
export class FinishGameTestAPI {
  private readonly progress = new InMemoryProgressRepository();
  private readonly sessions = new FixedSessionProvider();
  private readonly syncQueue = new InMemoryProgressSyncQueue();
  private readonly scoreQueue = new InMemoryScoreSubmissionQueue();
  private readonly eventBus = new RecordingEventBus();
  private readonly logger = new RecordingLogger();

  private gameKind: GameKind = 'aFinishedGame';
  private gameData: FinishedGameOverrides = {};
  private change: ProgressChange = { kind: 'improves' };
  private loggedIn = false;
  private savingFails = false;
  private sessionCheckFails = false;
  private syncQueueingFails = false;
  private scoreQueueingFails = false;

  private finishedGame: FinishedGameSummary | null = null;
  private evaluation: ProgressEvaluation | null = null;
  private result: FinishGameOutput | null = null;

  // GIVEN
  givenALoggedInPlayer(): this {
    this.loggedIn = true;
    return this;
  }

  givenThePlayerQuit(): this {
    this.gameKind = 'aQuit';
    return this;
  }

  givenTheLevelWasWonWithStars(stars: number): this {
    this.gameKind = 'aLevelVictory';
    this.change = { kind: 'levelWithStars', stars };
    return this;
  }

  givenASortLevelWasWon(): this {
    this.gameKind = 'aSortVictory';
    return this;
  }

  givenASortLevelWasLost(): this {
    this.gameKind = 'aSortDefeat';
    return this;
  }

  givenNothingChanges(): this {
    this.change = { kind: 'unchanged' };
    return this;
  }

  givenSavingFails(): this {
    this.savingFails = true;
    return this;
  }

  givenTheSessionCheckFails(): this {
    this.sessionCheckFails = true;
    return this;
  }

  givenQueueingTheSyncFails(): this {
    this.syncQueueingFails = true;
    return this;
  }

  givenQueueingTheScoreFails(): this {
    this.scoreQueueingFails = true;
    return this;
  }

  // WHEN
  async whenTheGameFinishes(): Promise<this> {
    const game = FinishedGameMother[this.gameKind](this.gameData);
    this.finishedGame = game;
    this.sessions.setActive(this.loggedIn);
    if (this.savingFails) this.progress.failSavingWith(PORT_FAILURE);
    if (this.sessionCheckFails) this.sessions.failWith(PORT_FAILURE);
    if (this.syncQueueingFails) this.syncQueue.failWith(PORT_FAILURE);
    if (this.scoreQueueingFails) this.scoreQueue.failWith(PORT_FAILURE);

    const useCase = new FinishGameUseCase({
      factories: this.factoriesFor(game),
      progress: this.progress,
      sessions: this.sessions,
      progressSyncQueue: this.syncQueue,
      scoreQueue: this.scoreQueue,
      eventBus: this.eventBus,
      logger: this.logger,
    });
    const outcome = await useCase.execute(game);
    this.result = outcome.isRight() ? outcome.value : null;
    return this;
  }

  // THEN: the result screen
  thenTheResultShowsTheFinishedGame(): this {
    const game = this.game();
    expect(this.output()).toMatchObject({
      score: game.score,
      seed: game.seed,
      reason: game.reason,
    });
    return this;
  }

  thenItIsANewRecord(): this {
    expect(this.output().isNewRecord).toBe(true);
    return this;
  }

  thenTheResultShowsStars(stars: number): this {
    expect(this.output().stars).toBe(stars);
    return this;
  }

  thenTheResultHasNoStars(): this {
    expect(this.output().stars).toBeNull();
    return this;
  }

  thenTheNextLevelIsUnlocked(): this {
    expect(this.output().unlockedLevelId).toBe(this.nextLevel());
    return this;
  }

  thenNoLevelIsUnlocked(): this {
    expect(this.output().unlockedLevelId).toBeNull();
    return this;
  }

  thenTheResultIsMarkedSaved(): this {
    expect(this.output().saveFailed).toBe(false);
    return this;
  }

  thenTheResultIsMarkedUnsaved(): this {
    expect(this.output().saveFailed).toBe(true);
    return this;
  }

  // THEN: local progress
  thenTheNewProgressIsSaved(): this {
    expect(this.evaluation?.progress).toBeDefined();
    expect(this.progress.saved()).toEqual([this.evaluation?.progress]);
    return this;
  }

  thenTheLevelIsSavedAsCompleted(): this {
    const game = this.game();
    expect(this.progress.saved()).toEqual([
      PlayerProgressMother.withACompletedLevel({
        gameId: game.gameId,
        levelId: game.levelId ?? undefined,
        bestScore: game.score,
        stars: NO_STARS,
      }),
    ]);
    return this;
  }

  thenNothingIsSaved(): this {
    expect(this.progress.saved()).toEqual([]);
    return this;
  }

  // THEN: queues
  thenTheProgressIsQueuedForSync(): this {
    expect(this.syncQueue.games()).toEqual([this.game().gameId]);
    return this;
  }

  thenTheProgressIsNotQueuedForSync(): this {
    expect(this.syncQueue.games()).toEqual([]);
    return this;
  }

  thenTheScoreIsQueuedForSubmission(): this {
    expect(this.scoreQueue.scores()).toEqual([this.game()]);
    return this;
  }

  thenNothingIsQueued(): this {
    expect(this.syncQueue.games()).toEqual([]);
    expect(this.scoreQueue.scores()).toEqual([]);
    return this;
  }

  // THEN: events
  thenGameFinishedIsPublished(): this {
    const game = this.game();
    expect(this.eventBus.events()).toEqual([
      {
        type: 'GameFinished',
        gameId: game.gameId,
        reason: game.reason,
        score: game.score,
        isNewRecord: this.expectsNewRecord(),
      },
    ]);
    return this;
  }

  thenLevelCompletedIsPublishedWithStars(stars: number): this {
    return this.expectLevelCompleted(stars);
  }

  thenLevelCompletedIsPublishedWithoutStars(): this {
    return this.expectLevelCompleted(null);
  }

  // THEN: warnings (CU-07 A3)
  thenItWarnsThatSavingFailed(): this {
    return this.expectOnlyWarning('Failed to save progress locally');
  }

  thenItWarnsThatTheSessionCheckFailed(): this {
    return this.expectOnlyWarning('Failed to check the account session');
  }

  thenItWarnsThatQueueingTheSyncFailed(): this {
    return this.expectOnlyWarning('Failed to queue progress sync');
  }

  thenItWarnsThatQueueingTheScoreFailed(): this {
    return this.expectOnlyWarning('Failed to queue score submission');
  }

  private expectLevelCompleted(stars: number | null): this {
    const game = this.game();
    expect(this.eventBus.events()).toEqual([
      {
        type: 'LevelCompleted',
        gameId: game.gameId,
        levelId: game.levelId,
        stars,
      },
    ]);
    return this;
  }

  private expectOnlyWarning(message: string): this {
    expect(this.logger.warnings()).toEqual([
      {
        message,
        context: { gameId: this.game().gameId, error: String(PORT_FAILURE) },
      },
    ]);
    return this;
  }

  /** One registry entry for the game: Sort's real model, or a model that decides as told. */
  private factoriesFor(game: FinishedGameSummary): VariantFactoryRegistry {
    const isSort =
      this.gameKind === 'aSortVictory' || this.gameKind === 'aSortDefeat';
    const model: IProgressModel = isSort
      ? new SortProgressModel((levelId) =>
          levelId === game.levelId ? NEXT_SORT_LEVEL : null,
        )
      : { evaluate: () => this.decide(game) };
    const factories = new VariantFactoryRegistry();
    factories.register(game.gameId, this.factoryWith(game.gameId, model));
    return factories;
  }

  private decide(game: FinishedGameSummary): ProgressEvaluation {
    const evaluation = this.evaluationFor(game);
    this.evaluation = evaluation;
    return evaluation;
  }

  private evaluationFor(game: FinishedGameSummary): ProgressEvaluation {
    switch (this.change.kind) {
      case 'unchanged':
        return {
          progress: null,
          isNewRecord: false,
          stars: null,
          unlockedLevelId: null,
          shouldSubmitScore: false,
        };
      case 'levelWithStars':
        return {
          progress: PlayerProgressMother.withACompletedLevel({
            gameId: game.gameId,
            levelId: game.levelId ?? undefined,
            bestScore: game.score,
            stars: this.change.stars,
          }),
          isNewRecord: true,
          stars: this.change.stars,
          unlockedLevelId: NEXT_FIT_LEVEL,
          shouldSubmitScore: true,
        };
      case 'improves':
        return {
          progress: PlayerProgressMother.aPlayerProgress({
            gameId: game.gameId,
            highScore: game.score,
          }),
          isNewRecord: true,
          stars: null,
          unlockedLevelId: null,
          shouldSubmitScore: true,
        };
    }
  }

  private factoryWith(gameId: GameId, model: IProgressModel): IVariantFactory {
    return {
      gameId,
      usesSeed: true,
      usesLevels: false,
      createEngine: () => {
        throw new Error('FinishGameTestAPI: no game session is played');
      },
      createProgressModel: () => model,
    };
  }

  private expectsNewRecord(): boolean {
    if (this.gameKind === 'aSortDefeat') return false;
    return this.gameKind === 'aSortVictory' || this.change.kind !== 'unchanged';
  }

  private nextLevel(): string {
    return this.gameKind === 'aSortVictory' ? NEXT_SORT_LEVEL : NEXT_FIT_LEVEL;
  }

  private game(): FinishedGameSummary {
    if (this.finishedGame === null) {
      throw new Error('FinishGameTestAPI: call whenTheGameFinishes() first');
    }
    return this.finishedGame;
  }

  private output(): FinishGameOutput {
    if (this.result === null) {
      throw new Error(
        'FinishGameTestAPI: the game did not finish with a result',
      );
    }
    return this.result;
  }
}
