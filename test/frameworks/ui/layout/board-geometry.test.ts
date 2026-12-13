import { HexCoord } from '@domain/engine/hex/hex-coord';
import { HexBoardProjection } from '@adapters/presentation/board/hex-board-projection';
import { createBoardGeometry } from '@frameworks/ui/layout/board-geometry';
const origin = { x: 20, y: 37 };
const coord = new HexCoord(-2, 1);
const create = (at: typeof origin, size: number) =>
  new HexBoardProjection(at, size);

it('reuses geometry across equivalent coordinates and keeps separate inset and tile corners', () => {
  const { project } = createBoardGeometry(create);
  const p = project(origin, 18);
  const next = project({ ...origin }, 18);
  expect(next).toBe(p);
  expect(next.centerOf(new HexCoord(-2, 1))).toBe(p.centerOf(coord));
  expect(next.cornersOf(new HexCoord(-2, 1), 0.9)).toBe(
    p.cornersOf(coord, 0.9),
  );
  expect(next.cornersOf(coord, 0.8)).toEqual(
    create(origin, 18).cornersOf(coord, 0.8),
  );
  expect(next.cornersOf(coord, 0.8)).not.toEqual(p.cornersOf(coord, 0.9));
  expect(next.coordAt(p.centerOf(coord))).toEqual(coord);
});
it('releases the previous viewport and projects free moving points without snapping', () => {
  const { project } = createBoardGeometry(create);
  const first = project(origin, 18);
  const moved = project({ x: 20, y: 38 }, 18);
  expect(moved.centerOf(coord).y).toBe(first.centerOf(coord).y + 1);
  const resized = project(origin, 19);
  expect(resized.cornersOf(coord)).toEqual(create(origin, 19).cornersOf(coord));
  expect(resized.cornersAt({ x: 2.25, y: 7.5 })).toEqual(
    create(origin, 19).cornersAt({ x: 2.25, y: 7.5 }),
  );
  expect(project(origin, 18)).not.toBe(first);
});
