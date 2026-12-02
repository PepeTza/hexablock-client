/** A short text drawn on a cell (a tile's value, a stack's height). */
export interface CellLabel {
  readonly text: string;
  readonly color: string;
}

/** How one cell of a demo looks: its colour and an optional label. */
export interface CellLook {
  readonly color: string;
  readonly label: CellLabel | null;
}

/**
 * Port (DIP) of a variant's cell renderer (`EXTENSIBILITY.md` §2): how a
 * cell's content looks, `undefined` for an empty cell. Each game screen
 * implements it with its own colours and draws its own board's cells with
 * it, so the menu demo (#118) shows each variant as its game does, through
 * one generic board and no `if` per variant.
 */
export interface ICellRenderer<TCell> {
  look(cell: TCell | undefined): CellLook;
}
