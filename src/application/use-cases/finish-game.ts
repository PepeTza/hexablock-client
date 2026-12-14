import type { VariantFactoryRegistry } from '@domain/engine/game/variant-factory';
import {
  emptyProgress,
  type GameId,
  type PlayerProgress,
} from '@domain/progress/player-progress';
import type { ProgressEvent } from '@domain/progress/progress-events';
import type {
  FinishedGameSummary,
  FinishReason,
  ProgressEvaluation,
} from '@domain/progress/progress-model';

import { Either } from '../common/either';
import { nextLevelAfter } from '../common/level-sequence';
import { ProgressUpdateQueue } from '../common/progress-update-queue';
import type { IEventBus } from '../ports/event-bus';
import type { ILevelRepository } from '../ports/level-repository';
import type { ILogger } from '../ports/logger';
import type { IProgressRepository } from '../ports/progress-repository';
import type { IAuthSessionStore } from '../ports/auth-session-store';
import type { IProgressSyncQueue } from '../ports/progress-sync-queue';
import type { IScoreSubmissionQueue } from '../ports/score-submission-queue';
import type { AsyncCommandService } from './use-case';

/** Command handled by `FinishGameUseCase`; `retrySave` skips re-submitting score/events. */
export type FinishGameCommand = FinishedGameSummary & {
  readonly retrySave?: boolean;
};

/** Result data returned to the victory or defeat screen (CU-07, RF-16). */
export interface FinishGameOutput {
  readonly score: number;
  readonly seed: number | null;
  readonly reason: FinishReason;
  readonly isNewRecord: boolean;
  readonly stars: number | null;
  readonly nextLevelId: string | null;
  readonly unlockedLevelId: string | null;
  /** `true` when local saving failed; the result screen is still shown (CU-07 A3). */
  readonly saveFailed: boolean;
}

/** Ports and registry injected into `FinishGameUseCase` (DIP). */
export interface FinishGameDeps {
  readonly levels: Pick<ILevelRepository, 'findByGame'>;
  readonly factories: VariantFactoryRegistry;
  readonly progress: IProgressRepository;
  readonly sessions: Pick<IAuthSessionStore, 'loadActive'>;
  readonly scoreQueue: IScoreSubmissionQueue;
  readonly progressSyncQueue: IProgressSyncQueue;
  readonly eventBus: IEventBus;
  readonly logger: ILogger;
  readonly progressUpdates?: ProgressUpdateQueue;
}

type ReadProgressResult =
  | { readonly ok: true; readonly progress: PlayerProgress }
  | { readonly ok: false };

/**
 * Generic use case CU-07 (Finish game): evaluates progress via the variant's
 * `IProgressModel` strategy, saves it locally, queues sync and score
 * submission when a session is active (RF-27), publishes the completion event
 * and returns the result screen data without conditionals per variant.
 *
 * Reading saved progress, saving locally, checking the account session,
 * queueing progress sync and queueing score submission all run through
 * `attempt` (CU-07 A3): if any fails, a warning is logged and the result is
 * still returned (marked `saveFailed: true` when reading or saving failed).
 * When `retrySave` is `true`, score submission and end-event publication are
 * skipped so retrying a failed local save never duplicates them.
 */
export class FinishGameUseCase implements AsyncCommandService<
  FinishGameCommand,
  FinishGameOutput
> {
  private readonly progressUpdates: ProgressUpdateQueue;

  constructor(private readonly deps: FinishGameDeps) {
    this.progressUpdates = deps.progressUpdates ?? new ProgressUpdateQueue();
  }

  async execute(
    summary: FinishGameCommand,
  ): Promise<Either<Error, FinishGameOutput>> {
    const { gameId, retrySave = false } = summary;
    const progressModel = this.deps.factories.get(gameId).createProgressModel();
    const { evaluation, session, read, saved } = await this.progressUpdates.run(
      gameId,
      async () => {
        const readResult = await this.attempt<ReadProgressResult>(
          'Failed to read saved progress',
          gameId,
          async () => ({
            ok: true,
            progress:
              (await this.deps.progress.findByGame(gameId)) ??
              emptyProgress(gameId),
          }),
          { ok: false },
        );
        const evaluated = this.evaluate(
          readResult,
          progressModel,
          gameId,
          summary,
        );

        const { progress } = evaluated;
        const wasSaved =
          progress !== null &&
          (await this.attempt(
            'Failed to save progress locally',
            gameId,
            async () => {
              await this.deps.progress.save(progress);
              return true;
            },
            false,
          ));

        const activeSession = await this.attempt(
          'Failed to check the account session',
          gameId,
          () => this.deps.sessions.loadActive(),
          null,
        );
        // Only what was saved is synced; otherwise old progress would be sent.
        if (activeSession !== null && wasSaved) {
          await this.attempt(
            'Failed to queue progress sync',
            gameId,
            () =>
              this.deps.progressSyncQueue.enqueue(gameId, activeSession.userId),
            undefined,
          );
        }
        return {
          evaluation: evaluated,
          session: activeSession,
          read: readResult,
          saved: wasSaved,
        };
      },
    );

    if (session !== null && !retrySave && evaluation.shouldSubmitScore) {
      await this.attempt(
        'Failed to queue score submission',
        gameId,
        () => this.deps.scoreQueue.enqueue(summary, session.userId),
        undefined,
      );
    }

    if (!retrySave) {
      this.deps.eventBus.publish(this.endEvent(summary, evaluation));
    }

    const { levelId } = summary;
    const nextLevelId =
      summary.reason === 'victory' && levelId !== null
        ? await this.attempt(
            'Failed to load the next level',
            gameId,
            async () =>
              nextLevelAfter(
                await this.deps.levels.findByGame(gameId),
                levelId,
              ),
            null,
          )
        : null;

    return Either.right({
      score: summary.score,
      seed: summary.seed,
      reason: summary.reason,
      isNewRecord: evaluation.isNewRecord,
      stars: evaluation.stars,
      nextLevelId,
      unlockedLevelId: evaluation.firstCompletion ? nextLevelId : null,
      saveFailed: !read.ok || (evaluation.progress !== null && !saved),
    });
  }

  /**
   * Evaluates against `emptyProgress` when reading failed only to keep
   * variant-intrinsic fields (`stars`, `shouldSubmitScore`) without risking
   * overwriting real progress (`progress: null`, `isNewRecord: false`, no unlock).
   */
  private evaluate(
    read: ReadProgressResult,
    progressModel: ReturnType<
      ReturnType<VariantFactoryRegistry['get']>['createProgressModel']
    >,
    gameId: GameId,
    summary: FinishedGameSummary,
  ): ProgressEvaluation {
    if (read.ok) {
      return progressModel.evaluate(read.progress, summary);
    }
    const intrinsic = progressModel.evaluate(emptyProgress(gameId), summary);
    return {
      progress: null,
      isNewRecord: false,
      stars: intrinsic.stars,
      firstCompletion: false,
      shouldSubmitScore: intrinsic.shouldSubmitScore,
    };
  }

  /**
   * Runs a step the result screen does not depend on (local save, session
   * check, queueing). If it throws, logs a warning and returns `fallback`, so
   * the player still sees the result (CU-07 A3, RF-27).
   */
  private async attempt<T>(
    message: string,
    gameId: GameId,
    step: () => Promise<T>,
    fallback: T,
  ): Promise<T> {
    try {
      return await step();
    } catch (error) {
      this.deps.logger.warn(message, {
        gameId,
        error: String(error),
      });
      return fallback;
    }
  }

  /** `LevelCompleted` when a level is won, `GameFinished` otherwise (CU-07 step 5). */
  private endEvent(
    summary: FinishedGameSummary,
    evaluation: ProgressEvaluation,
  ): ProgressEvent {
    if (summary.levelId !== null && summary.reason === 'victory') {
      return {
        type: 'LevelCompleted',
        gameId: summary.gameId,
        levelId: summary.levelId,
        stars: evaluation.stars,
      };
    }
    return {
      type: 'GameFinished',
      gameId: summary.gameId,
      reason: summary.reason,
      score: summary.score,
      isNewRecord: evaluation.isNewRecord,
    };
  }
}
