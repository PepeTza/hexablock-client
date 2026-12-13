import { Board } from '../../engine/board/board';
import type { BoardShape } from '../../engine/board/board-shape';
import { CommandHistory } from '../../engine/commands/command-history';
import type {
  DomainEvent,
  EventListener,
  ListenerErrorHandler,
} from '../../engine/events/domain-event';
import { GameEngine } from '../../engine/game/game-engine';
import type { HexCoord } from '../../engine/hex/hex-coord';
import { HexGeometry } from '../../engine/hex/hex-geometry';
import type { Piece } from '../../engine/pieces/piece';
import type { ICoord } from '../../engine/geometry/coord';
import {
  quitReason,
  type FinishedGameSummary,
} from '../../progress/progress-model';
import { completedFitScore, type FitScoreConfig } from './fit-progress-model';
import { FitRules, type FitMove, type FitRejectionReason } from './fit-rules';
import type { FitState, PieceId } from './fit-state';

export interface FitGameOptions {
  readonly listeners?: readonly EventListener[];
  readonly onListenerError?: ListenerErrorHandler;
}

/** Starts a Fit session from a typed figure and pieces resolved from the catalog. */
export function startFitGame(
  figure: BoardShape<HexCoord>,
  pieces: readonly Piece<HexCoord>[],
  options: FitGameOptions = {},
): GameEngine<
  PieceId,
  HexCoord,
  FitMove<HexCoord>,
  FitState<HexCoord>,
  DomainEvent,
  FitRejectionReason
> {
  return GameEngine.start({
    board: new Board<PieceId, HexCoord>(figure, new HexGeometry()),
    state: {
      score: 0,
      moveCount: 0,
      placedPieces: [],
      pendingPieces: pieces.map((piece, id) => ({ id, piece })),
    },
    // Placements do not award points; RN-18 scores a completed level.
    rules: new FitRules<HexCoord>({ pointsFor: () => 0 }),
    seed: null,
    history: CommandHistory.unlimited<FitMove<HexCoord>>(),
    listeners: options.listeners,
    onListenerError: options.onListenerError,
  });
}

/** Domain policy: score a completed Fit session using its active play time (RN-18). */
export function summarizeFitVictory<TCoord extends ICoord>(
  game: Pick<
    GameEngine<PieceId, TCoord, FitMove<TCoord>, FitState<TCoord>>,
    'state' | 'outcome'
  >,
  levelId: string,
  durationMs: number,
  scoreConfig?: FitScoreConfig,
): FinishedGameSummary | null {
  if (game.outcome !== 'victory') return null;
  return fitSummary(game.state, levelId, durationMs, 'victory', scoreConfig);
}

/**
 * Domain policy (CU-06 A5): the summary of a Fit level quit from pause. A
 * level its last move already completed is scored as won (`quitReason`);
 * otherwise it is a quit that keeps the progress as it was (CU-07 A1).
 */
export function summarizeFitQuit<TCoord extends ICoord>(
  game: Pick<
    GameEngine<PieceId, TCoord, FitMove<TCoord>, FitState<TCoord>>,
    'state' | 'outcome' | 'pendingOutcome'
  >,
  levelId: string,
  durationMs: number,
  scoreConfig?: FitScoreConfig,
): FinishedGameSummary {
  const reason = quitReason(game) === 'victory' ? 'victory' : 'quit';
  return fitSummary(game.state, levelId, durationMs, reason, scoreConfig);
}

function fitSummary<TCoord extends ICoord>(
  { moveCount, placedPieces, score }: FitState<TCoord>,
  levelId: string,
  durationMs: number,
  reason: 'victory' | 'quit',
  scoreConfig: FitScoreConfig | undefined,
): FinishedGameSummary {
  return {
    gameId: 'hexa-fit',
    levelId,
    reason,
    score:
      reason === 'victory'
        ? completedFitScore(
            moveCount,
            placedPieces.length,
            durationMs,
            scoreConfig,
          )
        : score,
    moveCount,
    durationMs,
    seed: null,
  };
}
