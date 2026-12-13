import type { IScoringPolicy } from '../../engine/scoring/scoring-policy';
import {
  DEFAULT_LINES_CELL_POINTS,
  DEFAULT_LINES_LINE_POINTS,
  DEFAULT_LINES_STREAK_BONUS,
} from './lines-rules-config';

export interface LinesResolution {
  readonly cellsPlaced: number;
  readonly linesCleared: number;
  readonly streak: number;
}

/** Strategy: award placement points and the D-08 combo and streak bonus. */
export class LinesScoringPolicy implements IScoringPolicy<LinesResolution> {
  constructor(
    private readonly cellPoints = DEFAULT_LINES_CELL_POINTS,
    private readonly linePoints = DEFAULT_LINES_LINE_POINTS,
    private readonly streakBonus = DEFAULT_LINES_STREAK_BONUS,
  ) {}

  pointsFor({ cellsPlaced, linesCleared, streak }: LinesResolution): number {
    const placementPoints = this.cellPoints * cellsPlaced;
    if (linesCleared === 0) {
      return placementPoints;
    }

    // D-08 proposal: https://github.com/PepeTza/hexablock-client/issues/31#issuecomment-6998461493
    const streakMultiplier = 1 + this.streakBonus * (streak - 1);
    return (
      placementPoints + this.linePoints * linesCleared ** 2 * streakMultiplier
    );
  }
}
