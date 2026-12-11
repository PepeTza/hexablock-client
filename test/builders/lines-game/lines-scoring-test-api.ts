import { LinesScoringPolicy } from '@domain/variants/hexa-lines/lines-scoring-policy';

/**
 * Testing API: the Hexa Lines scoring Strategy (D-08). Points for placing
 * cells, plus a bonus that grows with the square of the lines cleared and
 * with the streak. `given` records the points per cell and per line; `when`
 * scores one resolution; `then` checks the points.
 */
export class LinesScoringTestAPI {
  private points: { cell?: number; line?: number } = {};
  private awarded: number | null = null;

  // GIVEN
  givenThePointsPerCellAndPerLine(cell: number, line: number): this {
    this.points = { cell, line };
    return this;
  }

  // WHEN
  whenAPlacementIsScored(
    cellsPlaced: number,
    linesCleared: number,
    streak: number,
  ): this {
    this.awarded = new LinesScoringPolicy(
      this.points.cell,
      this.points.line,
    ).pointsFor({ cellsPlaced, linesCleared, streak });
    return this;
  }

  // THEN
  thenThePointsAre(points: number): this {
    expect(this.awarded).toBe(points);
    return this;
  }
}
