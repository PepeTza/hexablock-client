import type { PortraitLayoutRules } from '@adapters/presentation/board/board-layout';

/** Everything the portrait game screens share about their layout. */
export interface PortraitLayout extends PortraitLayoutRules {
  /**
   * Cell units added around the outermost cell centres of a board
   * (`extentOf`): a cell reaches one cell size past its centre at each side.
   */
  readonly cellMargin: number;
  /** Space above the header of a game screen, where the pause button sits. */
  readonly topInset: number;
  /** Where the pause button sits inside that space. */
  readonly pauseButton: { readonly top: number; readonly right: number };
  /**
   * Lines and height kept for the status message under a board, so a longer
   * message never moves or shrinks the board during a game.
   */
  readonly status: { readonly lines: number; readonly minHeight: number };
  /** Height of a label drawn with a board, which does not scale with it. */
  readonly labelHeight: number;
}

/**
 * The portrait layout of the game screens (RNF-07, D-30), in one place: the
 * app is locked to portrait (`app.json`), and each screen draws its board in
 * the space its header and controls leave (`BoardArea`), so the same values
 * fit a small phone, a large phone and a tablet.
 */
export const PORTRAIT_LAYOUT: PortraitLayout = {
  gutter: 12,
  maxContentWidth: 480,
  cellMargin: 2,
  // The pause button is 8 from the top, 16 of padding and an 18-high line
  // of text: 42; 10 more keep it off the header.
  topInset: 52,
  pauseButton: { top: 8, right: 12 },
  status: { lines: 2, minHeight: 44 },
  labelHeight: 20,
};
