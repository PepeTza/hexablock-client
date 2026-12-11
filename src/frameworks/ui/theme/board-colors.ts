import { ARCILLA_COLORS } from './arcilla-theme';

/**
 * Colours every board shares, in one place (design for change): the game
 * screens and their cell renderers for the menu demo (#118) read them here.
 */
export const BOARD_COLORS = {
  /** A cell with nothing on it, in every variant. */
  emptyCell: ARCILLA_COLORS.cellInsetMiddle,
} as const;
