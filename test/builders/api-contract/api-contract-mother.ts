import type { PendingScore } from '@application/ports/pending-score-store';
import type { PlayerProgress } from '@domain/progress/player-progress';

/** The credentials of the contract's player. */
export interface ContractPlayer {
  readonly username: string;
  readonly password: string;
}

/** The Hexa Sort spec v1 example of `api-contracts.md` §6. */
export interface SortSpecExample {
  readonly radius: number;
  readonly blocked: ReadonlyArray<{ readonly q: number; readonly r: number }>;
  readonly initialStacks: ReadonlyArray<{
    readonly cell: { readonly q: number; readonly r: number };
    readonly chips: readonly number[];
  }>;
  readonly colors: number;
  readonly tray: {
    readonly size: number;
    readonly minHeight: number;
    readonly maxHeight: number;
    readonly maxColorsPerStack: number;
  };
  readonly goals: number;
}

/** Every example of the contract, as `build` assembles and checks them. */
interface ContractExamples {
  readonly player: ContractPlayer;
  readonly token: string;
  readonly userId: string;
  readonly levelId: string;
  readonly instant: string;
  readonly expiry: string;
  readonly linesProgress: PlayerProgress;
  readonly linesScore: PendingScore;
  readonly sortSpec: SortSpecExample;
}

/** The API's launch date: no plausible game ends before it (`api-contracts.md` §5). */
const LAUNCH = Date.parse('2026-01-01T00:00:00.000Z');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Object Mother: the example values of the Pact contract with
 * the API (`api-contracts.md` §3-§6). The backend's provider states create
 * the data these examples need, so a change here needs the twin backend PR.
 * The values are the contract itself, so they are not shared with the other
 * Mothers. Every actor goes through `build`, which refuses nonsense and
 * returns the same values, in the same key order, every time: the contract
 * file is built from them byte by byte.
 */
export class ApiContractMother {
  /** The player the provider registers once (`pact_player`). */
  static aRegisteredPlayer(): ContractPlayer {
    return ApiContractMother.build().player;
  }

  /** The token the examples send; the provider swaps it for a real one. */
  static anExampleToken(): string {
    return ApiContractMother.build().token;
  }

  /** The id of the user the login answer describes. */
  static anExampleUserId(): string {
    return ApiContractMother.build().userId;
  }

  /** The id of the published Hexa Sort level. */
  static aLevelId(): string {
    return ApiContractMother.build().levelId;
  }

  /** The moment the answers say they were last updated or published. */
  static anExampleInstant(): string {
    return ApiContractMother.build().instant;
  }

  /** When the example token expires, far in the future. */
  static anExpiry(): string {
    return ApiContractMother.build().expiry;
  }

  /** Hexa Lines progress with a high score and no levels (endless game). */
  static aLinesProgress(): PlayerProgress {
    return ApiContractMother.build().linesProgress;
  }

  /**
   * A plausible finished Hexa Lines game, after the launch date. The API
   * answers `201` only the first time a `sessionId` arrives, so the provider
   * state must delete this session before the interaction runs.
   */
  static aPlausibleLinesScore(): PendingScore {
    return ApiContractMother.build().linesScore;
  }

  /** The Hexa Sort spec v1 example of `api-contracts.md` §6. */
  static aSortSpecExample(): SortSpecExample {
    return ApiContractMother.build().sortSpec;
  }

  private static build(): ContractExamples {
    const examples: ContractExamples = {
      player: { username: 'pact_player', password: 's3cretPass' },
      token: 'pact-example-token',
      userId: '7f1c2a4e-8b3d-4f5a-9c7e-1d2b3a4c5e6f',
      levelId: '9c4e2a4e-8b3d-4f5a-9c7e-1d2b3a4c5e6f',
      instant: '2026-12-04T10:00:00.000Z',
      expiry: '2099-01-01T00:00:00.000Z',
      linesProgress: { gameId: 'hexa-lines', highScore: 900, levels: {} },
      linesScore: {
        sessionId: '6f1c2a4e-8b3d-4f5a-9c7e-1d2b3a4c5e6f',
        userId: 'pact-user',
        gameId: 'hexa-lines',
        levelId: null,
        score: 120,
        seed: 42,
        moveCount: 10,
        durationMs: 60000,
        finishedAt: Date.parse('2026-12-01T10:00:00.000Z'),
      },
      sortSpec: {
        radius: 2,
        blocked: [{ q: 0, r: 0 }],
        initialStacks: [{ cell: { q: 1, r: -1 }, chips: [0, 0, 1] }],
        colors: 4,
        tray: { size: 1, minHeight: 2, maxHeight: 6, maxColorsPerStack: 2 },
        goals: 5,
      },
    };
    const { player, token, linesScore, linesProgress } = examples;
    const ids = [examples.userId, examples.levelId, linesScore.sessionId];
    if (
      player.username.trim() === '' ||
      player.password === '' ||
      token.trim() === '' ||
      ids.some((id) => !UUID.test(id)) ||
      !(linesScore.score >= 0) ||
      !(linesScore.moveCount >= 0) ||
      !(linesScore.durationMs >= 0) ||
      !(linesScore.finishedAt > LAUNCH) ||
      !(linesProgress.highScore >= 0)
    ) {
      throw new Error('ApiContractMother: refused a nonsense example');
    }
    return examples;
  }
}
