import type {
  IGameSession,
  IVariantFactory,
  VariantStartContext,
} from '@domain/engine/game/variant-factory';
import type { GameId } from '@domain/progress/player-progress';
import type { IProgressModel } from '@domain/progress/progress-model';

export interface VariantUsage {
  readonly usesSeed: boolean;
  readonly usesLevels: boolean;
}

const UNCHANGED_PROGRESS: IProgressModel = {
  evaluate: () => ({
    progress: null,
    isNewRecord: false,
    stars: null,
    firstCompletion: false,
    shouldSubmitScore: false,
  }),
};

/** Fake: a variant factory that keeps the start of every game it creates. */
export class RecordingVariantFactory<
  TOptions = undefined,
> implements IVariantFactory<IGameSession, TOptions> {
  private readonly starts: VariantStartContext<TOptions>[] = [];
  readonly usesSeed: boolean;
  readonly usesLevels: boolean;

  constructor(
    readonly gameId: GameId,
    usage: VariantUsage,
  ) {
    this.usesSeed = usage.usesSeed;
    this.usesLevels = usage.usesLevels;
  }

  createEngine(context: VariantStartContext<TOptions>): IGameSession {
    this.starts.push(context);
    return {
      seed: context.seed,
      state: { score: 0, moveCount: 0 },
      status: 'playing',
      outcome: null,
      subscribe: () => () => undefined,
      applyMove: () => ({ kind: 'rejected', reason: 'not played' }),
      pause: () => undefined,
      resume: () => undefined,
      resolutionDone: () => undefined,
    };
  }

  createProgressModel(): IProgressModel {
    return UNCHANGED_PROGRESS;
  }

  gamesStarted(): readonly VariantStartContext<TOptions>[] {
    return [...this.starts];
  }
}
