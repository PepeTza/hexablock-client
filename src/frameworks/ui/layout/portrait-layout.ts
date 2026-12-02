import type { PortraitLayoutRules } from '@adapters/presentation/board/board-layout';

/**
 * The portrait layout of the game screens (RNF-07), in one place: the app
 * is locked to portrait (`app.json`), and each screen draws its board in
 * the space its header and controls leave (`useAvailableArea`), so the same
 * values fit a small phone, a large phone and a tablet.
 */
export const PORTRAIT_LAYOUT = {
  /** Free space at each side of a board. */
  gutter: 12,
  /** Widest a board gets, so it stays readable on a tablet. */
  maxContentWidth: 480,
  /**
   * Cell units added around the outermost cell centres of a board: a cell
   * reaches one cell size past its centre at each side.
   */
  cellMargin: 2,
  /** Space above the header of a game screen, where the pause button sits. */
  topInset: 52,
  /** Where the pause button sits inside that space. */
  pauseButton: { top: 8, right: 12 },
} as const satisfies PortraitLayoutRules & {
  readonly cellMargin: number;
  readonly topInset: number;
  readonly pauseButton: { readonly top: number; readonly right: number };
};
