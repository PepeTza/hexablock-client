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
import { FitProgressModel } from '@domain/variants/hexa-fit/fit-progress-model';
import { LinesVariantFactory } from '@domain/variants/hexa-lines/lines-variant-factory';
import { SortProgressModel } from '@domain/variants/hexa-sort/sort-progress-model';

import {
  type FinishGameOutput,
  FinishGameUseCase,
} from '@application/use-cases/finish-game';

import {
  type SessionState,
  storedSessionFor,
} from '../auth-session/session-state';
import { InMemoryAuthSessionStore } from '../fakes/in-memory-auth-session-store';
import { InMemoryProgressRepository } from '../fakes/in-memory-progress-repository';
import { InMemoryProgressSyncQueue } from '../fakes/in-memory-progress-sync-queue';
import { InMemoryScoreSubmissionQueue } from '../fakes/in-memory-score-submission-queue';
import { RecordingEventBus } from '../fakes/recording-event-bus';
import { RecordingLogger } from '../fakes/recording-logger';
import { PlayerProgressMother } from '../player-progress/player-progress-mother';
import { FinishedGameMother } from './finished-game-mother';

type GameKind =
  'aFinishedGame' | 'aQuit' | 'aLevelVictory' | 'aSortVictory' | 'aSortDefeat';

/** The variants whose real progress model decides, instead of the scripted one. */
type RealModel = 'fit' | 'lines' | 'sort' | null;

/** What the scripted progress model decides, for the other games. */
type ProgressChange =
  | { readonly kind: 'improves' }
  | { readonly kind: 'unchanged' }
  | { readonly kind: 'levelWithStars'; readonly stars: number };

const NEXT_FIT_LEVEL = 'fit-02';
const NEXT_SORT_LEVEL = 'sort-02';
/** The star scores of the Fit level that is played, and the level it unlocks. */
const FIT_LEVEL_REWARDS = {
  twoStars: 650,
  threeStars: 800,
};
const PORT_FAILURE = new Error('unavailable');

/**
 * Testing API: finishing a game (CU-07). Fit, Lines and Sort games can be
 * decided by their real progress model; the rest by a scripted one. `given`
 * only records conditions; `when` builds the finished game with the Mother,
 * wires the fakes and runs `FinishGameUseCase`; `then` holds the assertions,
 * on the final state of the fakes and on the result.
 */
export class FinishGameTestAPI {
  private readonly progress = new InMemoryProgressRepository();
  private readonly syncQueue = new InMemoryProgressSyncQueue();
  private readonly scoreQueue = new InMemoryScoreSubmissionQueue();
  private readonly eventBus = new RecordingEventBus();
  private readonly logger = new RecordingLogger();

  private gameKind: GameKind = 'aFinishedGame';
  private change: ProgressChange = { kind: 'improves' };
  private realModel: RealModel = null;
  private score: number | undefined;
  private previousBest: number | null = null;
  private savedHighScore: number | null = null;
  private sessionState: SessionState = 'none';
  /** What the scenario expects the result to say, recorded by the givens. */
  private expectedNewRecord = true;
  private catalogNextLevel: string | null = null;
  private expectedNextLevel: string | null = null;
  private expectedUnlockedLevel: string | null = null;
  private loadingLevelsFails = false;
  private readingFails = false;
  private savingFails = false;
  private retrySave = false;
  private sessionCheckFails = false;
  private syncQueueingFails = false;
  private scoreQueueingFails = false;

  private finishedGame: FinishedGameSummary | null = null;
  private evaluation: ProgressEvaluation | null = null;
  private result: FinishGameOutput | null = null;

  // GIVEN
  givenALoggedInPlayer(): this {
    this.sessionState = 'active';
    return this;
  }

  givenAnExpiredSession(): this {
    this.sessionState = 'expired';
    return this;
  }

  givenThePlayerQuit(): this {
    this.gameKind = 'aQuit';
    return this;
  }

  givenALevelWasQuit(): this {
    this.gameKind = 'aQuit';
    this.realModel = 'fit';
    this.catalogNextLevel = NEXT_FIT_LEVEL;
    this.expectedNewRecord = false;
    return this;
  }

  givenTheLevelWasWonWithStars(stars: number): this {
    this.gameKind = 'aLevelVictory';
    this.change = { kind: 'levelWithStars', stars };
    this.catalogNextLevel = NEXT_FIT_LEVEL;
    this.expectedNextLevel = NEXT_FIT_LEVEL;
    this.expectedUnlockedLevel = NEXT_FIT_LEVEL;
    return this;
  }

  givenAFitLevelWasWonWithAScoreOf(score: number): this {
    this.gameKind = 'aLevelVictory';
    this.realModel = 'fit';
    this.score = score;
    this.catalogNextLevel = NEXT_FIT_LEVEL;
    this.expectedNextLevel = NEXT_FIT_LEVEL;
    this.expectedUnlockedLevel = NEXT_FIT_LEVEL;
    return this;
  }

  givenALinesGameEndedWithAScoreOf(score: number): this {
    this.gameKind = 'aFinishedGame';
    this.realModel = 'lines';
    this.score = score;
    return this;
  }

  givenTheSavedHighScoreIs(highScore: number): this {
    this.savedHighScore = highScore;
    return this;
  }

  givenASortLevelWasWon(): this {
    this.gameKind = 'aSortVictory';
    this.realModel = 'sort';
    this.catalogNextLevel = NEXT_SORT_LEVEL;
    this.expectedNextLevel = NEXT_SORT_LEVEL;
    this.expectedUnlockedLevel = NEXT_SORT_LEVEL;
    return this;
  }

  givenASortLevelWasLost(): this {
    this.gameKind = 'aSortDefeat';
    this.realModel = 'sort';
    this.catalogNextLevel = NEXT_SORT_LEVEL;
    this.expectedNewRecord = false;
    return this;
  }

  givenAReplayWithBestScore(best: number, score = 500): this {
    this.previousBest = best;
    this.score = score;
    this.expectedNewRecord = score > best;
    this.expectedUnlockedLevel = null;
    return this;
  }

  givenTheLastLevel(): this {
    this.catalogNextLevel = null;
    this.expectedNextLevel = null;
    this.expectedUnlockedLevel = null;
    return this;
  }

  givenLoadingLevelsFails(): this {
    this.loadingLevelsFails = true;
    this.expectedNextLevel = null;
    this.expectedUnlockedLevel = null;
    return this;
  }

  givenNothingChanges(): this {
    this.change = { kind: 'unchanged' };
    this.expectedNewRecord = false;
    return this;
  }

  givenReadingProgressFails(): this {
    this.readingFails = true;
    this.expectedNewRecord = false;
    return this;
  }

  givenRetryingLocalSave(): this {
    this.retrySave = true;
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
    const game = FinishedGameMother[this.gameKind](
      this.score === undefined ? {} : { score: this.score },
    );
    this.finishedGame = game;
    if (this.previousBest !== null && game.levelId !== null) {
      this.progress.holding(
        PlayerProgressMother.withTheLevels(
          [
            {
              id: game.levelId,
              completed: true,
              bestScore: this.previousBest,
              stars: 0,
            },
          ],
          { gameId: game.gameId },
        ),
      );
    }
    if (this.savedHighScore !== null) {
      this.progress.holding(
        PlayerProgressMother.aPlayerProgress({
          gameId: game.gameId,
          highScore: this.savedHighScore,
        }),
      );
    }
    const sessions = new InMemoryAuthSessionStore(
      storedSessionFor(this.sessionState),
    );
    if (this.readingFails) this.progress.failLoadingWith(PORT_FAILURE);
    if (this.savingFails) this.progress.failSavingWith(PORT_FAILURE);
    if (this.sessionCheckFails) sessions.failLoadingWith(PORT_FAILURE);
    if (this.syncQueueingFails) this.syncQueue.failWith(PORT_FAILURE);
    if (this.scoreQueueingFails) this.scoreQueue.failWith(PORT_FAILURE);

    const useCase = new FinishGameUseCase({
      levels: {
        findByGame: (gameId) => {
          if (this.loadingLevelsFails) return Promise.reject(PORT_FAILURE);
          if (game.levelId === null) return Promise.resolve([]);
          if (this.catalogNextLevel !== null) {
            return Promise.resolve([
              { gameId, id: this.catalogNextLevel, order: 5 },
              { gameId, id: game.levelId, order: 2 },
            ]);
          }
          return Promise.resolve([{ gameId, id: game.levelId, order: 2 }]);
        },
      },
      factories: this.factoriesFor(game),
      progress: this.progress,
      sessions,
      progressSyncQueue: this.syncQueue,
      scoreQueue: this.scoreQueue,
      eventBus: this.eventBus,
      logger: this.logger,
    });
    const outcome = await useCase.execute(
      this.retrySave ? { ...game, retrySave: true } : game,
    );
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

  thenItIsNotANewRecord(): this {
    expect(this.output().isNewRecord).toBe(false);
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
    expect(this.expectedUnlockedLevel).not.toBeNull();
    expect(this.output().unlockedLevelId).toBe(this.expectedUnlockedLevel);
    return this;
  }

  thenTheNextLevelIsOffered(): this {
    expect(this.expectedNextLevel).not.toBeNull();
    expect(this.output().nextLevelId).toBe(this.expectedNextLevel);
    return this;
  }

  thenNoNextLevelIsOffered(): this {
    expect(this.output().nextLevelId).toBeNull();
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

  thenTheLevelIsSavedAsCompletedWithStars(stars: number): this {
    const game = this.game();
    expect(this.progress.saved()).toEqual([
      PlayerProgressMother.withACompletedLevel({
        gameId: game.gameId,
        levelId: game.levelId ?? undefined,
        bestScore: game.score,
        stars,
      }),
    ]);
    return this;
  }

  thenTheNewHighScoreIsSaved(): this {
    const game = this.game();
    expect(this.progress.saved()).toEqual([
      PlayerProgressMother.aPlayerProgress({
        gameId: game.gameId,
        highScore: game.score,
      }),
    ]);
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

  thenNoScoreIsQueued(): this {
    expect(this.scoreQueue.scores()).toEqual([]);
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
        isNewRecord: this.expectedNewRecord,
      },
    ]);
    return this;
  }

  thenNoEndEventIsPublished(): this {
    expect(this.eventBus.events()).toEqual([]);
    return this;
  }

  thenLevelCompletedIsPublishedWithStars(stars: number): this {
    return this.expectLevelCompleted(stars);
  }

  thenLevelCompletedIsPublishedWithoutStars(): this {
    return this.expectLevelCompleted(null);
  }

  // THEN: warnings (CU-07 A3)
  thenItWarnsThatReadingProgressFailed(): this {
    return this.expectOnlyWarning('Failed to read saved progress');
  }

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

  thenItWarnsThatLoadingNextLevelFailed(): this {
    return this.expectOnlyWarning('Failed to load the next level');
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

  /** One registry entry for the game: a variant's real model, or a model that decides as told. */
  private factoriesFor(game: FinishedGameSummary): VariantFactoryRegistry {
    const factories = new VariantFactoryRegistry();
    factories.register(this.factoryWith(game.gameId, this.modelFor(game)));
    return factories;
  }

  private modelFor(game: FinishedGameSummary): IProgressModel {
    switch (this.realModel) {
      case 'fit':
        return new FitProgressModel((levelId) =>
          levelId === game.levelId ? FIT_LEVEL_REWARDS : undefined,
        );
      case 'lines':
        return new LinesVariantFactory().createProgressModel();
      case 'sort':
        return new SortProgressModel();
      case null:
        return { evaluate: () => this.decide(game) };
    }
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
          firstCompletion: false,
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
          firstCompletion: true,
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
          firstCompletion: false,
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
