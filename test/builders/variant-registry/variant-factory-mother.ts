import type {
  IGameSession,
  IVariantFactory,
} from '@domain/engine/game/variant-factory';
import type { IProgressModel } from '@domain/progress/progress-model';

export interface VariantFactoryOverrides {
  readonly gameId?: string;
}

/** What the stub session answers to every move. */
export const STUB_REJECTION = 'stub';

/**
 * Object Mother (test data): variant factories as the registry sees them.
 * `aVariantFactory` is the neutral actor: a factory for `hexa-lines` whose
 * session rejects every move and whose progress model changes nothing.
 */
export class VariantFactoryMother {
  static aVariantFactory(
    overrides: VariantFactoryOverrides = {},
  ): IVariantFactory {
    return VariantFactoryMother.build({ gameId: 'hexa-lines', ...overrides });
  }

  private static build(
    data: Required<VariantFactoryOverrides>,
  ): IVariantFactory {
    if (data.gameId.trim() === '') {
      throw new Error('VariantFactoryMother: refused an empty game id');
    }
    const progressModel: IProgressModel = {
      evaluate: () => ({
        progress: null,
        isNewRecord: false,
        stars: null,
        firstCompletion: false,
        shouldSubmitScore: false,
      }),
    };
    const session: IGameSession = {
      seed: null,
      state: { score: 0, moveCount: 0 },
      status: 'playing',
      outcome: null,
      subscribe: () => () => undefined,
      applyMove: () => ({ kind: 'rejected', reason: STUB_REJECTION }),
      pause: () => undefined,
      resume: () => undefined,
      resolutionDone: () => undefined,
    };
    return {
      gameId: data.gameId,
      usesSeed: false,
      usesLevels: false,
      createEngine: () => session,
      createProgressModel: () => progressModel,
    };
  }
}
