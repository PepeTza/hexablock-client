import { useMemo } from 'react';
import { extentOf } from '@adapters/presentation/board/board-layout';
import type { BoardProjectionFactory } from '@adapters/presentation/board/board-projection';
import type { ICoord } from '@domain/engine/geometry/coord';
import { createBoardGeometry } from './board-geometry';
import { PORTRAIT_LAYOUT } from './portrait-layout';

export function useBoardGeometry<T extends ICoord>(
  create: BoardProjectionFactory<T>,
  board: readonly { coord: T }[],
) {
  const { unit, project } = useMemo(
    () => createBoardGeometry(create),
    [create],
  );
  const extent = useMemo(
    () =>
      extentOf(
        board.map(({ coord }) => unit.centerOf(coord)),
        PORTRAIT_LAYOUT.cellMargin,
      ),
    [board, unit],
  );
  return { unit, project, extent };
}
