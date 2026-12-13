import type { BoardPoint } from '@adapters/presentation/board/board-projection';

/**
 * Fake corner source for the UI polygon helpers (`StackCornersAt`): every
 * cell is a square of `size`, so the expected corners are easy to read.
 * Scale 1 draws the visible base size, like the real projection.
 */
export class SquareCorners {
  constructor(private readonly size: number) {}

  /** The corners of the square around `center`, clockwise from top left. */
  readonly cornersAt = (
    { x, y }: BoardPoint,
    scale = 1,
  ): readonly BoardPoint[] => {
    const half = (this.size * scale) / 2;
    return [
      { x: x - half, y: y - half },
      { x: x + half, y: y - half },
      { x: x + half, y: y + half },
      { x: x - half, y: y + half },
    ];
  };
}
