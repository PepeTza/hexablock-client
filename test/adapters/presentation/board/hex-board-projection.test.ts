import { BoardShape } from '@domain/engine/board/board-shape';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import { HexGeometry } from '@domain/engine/hex/hex-geometry';

import { HexBoardProjection } from '@adapters/presentation/board/hex-board-projection';

describe('HexBoardProjection', () => {
  it('should_return_pointy_top_vertices_when_projecting_a_cell', () => {
    // Arrange
    const projection = new HexBoardProjection({ x: 10, y: 20 }, 8);
    const coord = new HexCoord(1, 2);
    const center = projection.centerOf(coord);

    // Act
    const corners = projection.cornersOf(coord);
    const scaled = projection.cornersOf(coord, 0.5);

    // Assert
    expect(corners).toHaveLength(6);
    expect(scaled[2]?.y).toBeCloseTo(center.y + 4);
    const halfWidth = 4 * Math.sqrt(3);
    const offsets = [
      [halfWidth, -4],
      [halfWidth, 4],
      [0, 8],
      [-halfWidth, 4],
      [-halfWidth, -4],
      [0, -8],
    ];
    corners.forEach(({ x, y }, index) => {
      const [dx = 0, dy = 0] = offsets[index] ?? [];
      expect(x - center.x).toBeCloseTo(dx);
      expect(y - center.y).toBeCloseTo(dy);
    });
  });

  it('should_scale_vertices_when_projecting_around_a_custom_center', () => {
    // Arrange
    const projection = new HexBoardProjection({ x: 10, y: 20 }, 12);
    const center = { x: 3, y: -7 };

    // Act
    const corners = projection.cornersAt(center, 0.5);

    // Assert
    expect(corners).toHaveLength(6);
    expect(corners[2]?.x).toBeCloseTo(3);
    expect(corners[2]?.y).toBeCloseTo(-1);
    for (const corner of corners) {
      expect(Math.hypot(corner.x - center.x, corner.y - center.y)).toBeCloseTo(
        6,
      );
    }
  });

  it('should_round_trip_when_projecting_all_61_board_cells', () => {
    // Arrange
    const shape = BoardShape.ofRadius(new HexGeometry(), 4);
    const projection = new HexBoardProjection({ x: 143, y: 185 }, 26);

    // Act
    const roundTrips = shape.coords.map((coord) =>
      projection.coordAt(projection.centerOf(coord)),
    );

    // Assert
    expect(roundTrips).toEqual(shape.coords);
    expect(roundTrips).toHaveLength(61);
  });

  it('should_choose_the_adjacent_cell_when_the_pointer_is_past_the_boundary', () => {
    // Arrange
    const projection = new HexBoardProjection({ x: 0, y: 0 }, 20);

    // Act
    const coord = projection.coordAt({ x: 19, y: 0 });

    // Assert
    expect(coord).toEqual(new HexCoord(1, 0));
  });

  it('should_reject_a_non_positive_cell_size_when_constructed', () => {
    // Arrange
    const origin = { x: 0, y: 0 };

    // Act
    const construct = () => new HexBoardProjection(origin, 0);

    // Assert
    expect(construct).toThrow(RangeError);
  });
});
