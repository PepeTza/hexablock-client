import { DEFAULT_CLEAR_AT } from '@domain/variants/hexa-sort/sort-rules';

/**
 * Object Mother: the stacks the Hexa Sort tests name, built around the colour
 * on top of the tray so a placement always does what the test says. `colors`
 * is the level's colour count, never assumed. Each actor returns the chips,
 * bottom to top.
 */
export class ColorStackMother {
  /** One chip of `color` on a chip of another colour: it joins the cascade. */
  static readonly matching = (color: number, colors: number): number[] => [
    (color + 1) % colors,
    color,
  ];

  /**
   * A run of `color` one chip short of a goal, on another colour: any run of
   * that colour joining it completes a goal (RN-23), and it always wins the
   * transfer because a tray run is shorter.
   */
  static readonly towerOf = (color: number, colors: number): number[] =>
    ColorStackMother.towerFor(color, 1, colors);

  /**
   * A run of `color` that a run of `run` chips of that colour completes as a
   * goal (RN-23), on another colour.
   */
  static readonly towerFor = (
    color: number,
    run: number,
    colors: number,
  ): number[] => [
    (color + 1) % colors,
    ...Array<number>(DEFAULT_CLEAR_AT - run).fill(color),
  ];

  /**
   * A run of `color` one chip short of a goal, on the first colour outside
   * `taken`: once the goal removes the run, its base stays on the cell and
   * joins no neighbour of those colours.
   */
  static readonly towerOnALoneColour = (
    color: number,
    taken: readonly number[],
    colors: number,
  ): number[] => {
    const base = Array.from({ length: colors }, (_, each) => each).find(
      (each) => each !== color && !taken.includes(each),
    );
    if (base === undefined)
      throw new Error('ColorStackMother: no colour is left for the base');
    return [base, ...ColorStackMother.towerOf(color, colors).slice(1)];
  };

  /** A stack of another colour than `color`: it never joins the cascade. */
  static readonly otherThan = (color: number, colors: number): number[] => [
    (color + 1) % colors,
  ];

  /** Two chips of another colour than `color`. */
  static readonly twoOtherThan = (color: number, colors: number): number[] => [
    (color + 1) % colors,
    (color + 1) % colors,
  ];
}
