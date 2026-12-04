import type { PendingScore } from '@application/ports/pending-score-store';
import type { PlayerProgress } from '@domain/progress/player-progress';

/** The credentials of the contract's player. */
export interface ContractPlayer {
  readonly username: string;
  readonly password: string;
}

/**
 * Object Mother (Testing API): the example values of the Pact contract with
 * the API (`api-contracts.md` §3-§6). The backend's provider states create
 * the data these examples need, so a change here needs the twin backend PR.
 * Every method returns a new object, so a test can never change another's.
 */
export class ApiContractMother {
  /** The player the provider registers once (`pact_player`). */
  static player(): ContractPlayer {
    return { username: 'pact_player', password: 's3cretPass' };
  }

  /** The token the examples send; the provider swaps it for a real one. */
  static token(): string {
    return 'pact-example-token';
  }

  /** Hexa Lines progress with a high score and no levels (endless game). */
  static linesProgress(): PlayerProgress {
    return { gameId: 'hexa-lines', highScore: 900, levels: {} };
  }

  /**
   * A plausible finished Hexa Lines game, after the launch date. The API
   * answers `201` only the first time a `sessionId` arrives, so the provider
   * state must delete this session before the interaction runs.
   */
  static linesScore(): PendingScore {
    return {
      sessionId: '6f1c2a4e-8b3d-4f5a-9c7e-1d2b3a4c5e6f',
      userId: 'pact-user',
      gameId: 'hexa-lines',
      levelId: null,
      score: 120,
      seed: 42,
      moveCount: 10,
      durationMs: 60000,
      finishedAt: Date.parse('2026-12-01T10:00:00.000Z'),
    };
  }

  /** The Hexa Sort spec v1 example of `api-contracts.md` §6. */
  static sortSpecExample() {
    return {
      radius: 2,
      blocked: [{ q: 0, r: 0 }],
      initialStacks: [{ cell: { q: 1, r: -1 }, chips: [0, 0, 1] }],
      colors: 4,
      tray: { size: 1, minHeight: 2, maxHeight: 6, maxColorsPerStack: 2 },
      goals: 5,
    } as const;
  }
}
