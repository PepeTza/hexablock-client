import { buildZigzagLevelMap } from '@frameworks/ui/layout/level-map-layout';

describe('buildZigzagLevelMap', () => {
  it('should_return_empty_nodes_and_segments_when_count_is_zero', () => {
    // Arrange
    const width = 360;

    // Act
    const layout = buildZigzagLevelMap(0, width);

    // Assert
    expect(layout.nodes).toEqual([]);
    expect(layout.segments).toEqual([]);
    expect(layout.width).toBe(360);
    expect(layout.height).toBeGreaterThan(0);
  });

  it('should_center_single_node_and_emit_no_segments_when_count_is_one', () => {
    // Arrange
    const width = 360;

    // Act
    const layout = buildZigzagLevelMap(1, width);

    // Assert
    expect(layout.nodes).toHaveLength(1);
    expect(layout.nodes[0]?.x).toBe(180);
    expect(layout.segments).toEqual([]);
  });

  it('should_alternate_horizontal_positions_and_climb_from_bottom_to_top_across_levels', () => {
    // Arrange
    const width = 380;

    // Act
    const layout = buildZigzagLevelMap(6, width);

    // Assert
    expect(layout.nodes).toHaveLength(6);
    expect(layout.segments).toHaveLength(5);
    const [n0, n1, n2, n3] = layout.nodes;
    expect(n1?.x).toBeGreaterThan(n0?.x ?? 0);
    expect(n2?.x).toBe(n0?.x);
    expect(n3?.x).toBeLessThan(n0?.x ?? 0);
    for (let i = 1; i < layout.nodes.length; i += 1) {
      const prev = layout.nodes[i - 1];
      const curr = layout.nodes[i];
      expect(curr?.y).toBeLessThan(prev?.y ?? 0);
      expect(curr?.x).toBeGreaterThanOrEqual(layout.nodeRadius);
      expect(curr?.x).toBeLessThanOrEqual(layout.width - layout.nodeRadius);
    }
  });
  it('fits ten levels in a 640 dp portrait map', () => {
    const layout = buildZigzagLevelMap(10, 390);

    expect(layout.height).toBeLessThanOrEqual(640);
  });
});
