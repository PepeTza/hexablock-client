import { SortScoringPolicy } from '@domain/variants/hexa-sort/sort-scoring-policy';

/**
 * Testing API: the Hexa Sort scoring Strategy (RN-40). Each cleared chip is
 * worth the chip value, and a cascade that completes k goals multiplies its
 * points by k. The game always uses the default chip value, so the
 * configured one is reached only here. `given` records the chip value;
 * `when` scores one cascade; `then` checks the points.
 */
export class SortScoringTestAPI {
  private chipValue: number | undefined;
  private points: number | null = null;

  // GIVEN
  givenTheChipValue(points: number): this {
    this.chipValue = points;
    return this;
  }

  // WHEN
  whenACascadeIsScored(transfers: number, goals: number, chips: number): this {
    this.points = new SortScoringPolicy(this.chipValue).pointsFor({
      transfers,
      goals,
      chipsCleared: chips,
    });
    return this;
  }

  // THEN
  thenThePointsAre(points: number): this {
    expect(this.points).toBe(points);
    return this;
  }
}
