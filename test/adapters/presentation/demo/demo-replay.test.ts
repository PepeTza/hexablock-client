import {
  aPaintDemo,
  colorsOf,
  paintAt,
  playThrough,
} from '@test/builders/demo-test-builder';

describe('DemoReplay', () => {
  it('should_expose_unit_corners_when_reading_a_demo_frame', () => {
    // Arrange
    const demo = aPaintDemo();

    // Act
    const frame = demo.frame;

    // Assert
    for (const { center, corners } of frame) {
      expect(corners).toHaveLength(6);
      expect(corners[2]?.x).toBeCloseTo(center.x);
      expect(corners[2]?.y).toBeCloseTo(center.y + 1);
    }
  });

  it('should_replay_the_same_frames_when_the_demo_runs_twice', () => {
    // Arrange
    const first = playThrough(aPaintDemo());

    // Act
    const second = playThrough(aPaintDemo());

    // Assert (RN-05): same seed and moves, same game.
    expect(second.frames).toEqual(first.frames);
    expect(first.steps).toEqual(['played', 'played', 'played']);
  });

  it('should_show_each_move_on_the_board_when_it_is_played', () => {
    // Arrange
    const demo = aPaintDemo();

    // Act
    demo.step();

    // Assert: through the variant's renderer.
    expect(colorsOf(demo.frame)).toEqual(['black', 'white', 'white']);
  });

  it('should_start_again_from_the_first_board_when_the_last_move_was_played', () => {
    // Arrange
    const demo = aPaintDemo();
    const start = colorsOf(demo.frame);
    playThrough(demo);

    // Act
    const step = demo.step();

    // Assert: a loop.
    expect(step).toBe('restarted');
    expect(colorsOf(demo.frame)).toEqual(start);
  });

  it('should_start_again_when_the_engine_rejects_a_move', () => {
    // Arrange: the second move paints a cell that is already painted.
    const demo = aPaintDemo([paintAt(0), paintAt(0), paintAt(1)]);
    demo.step();

    // Act
    const step = demo.step();

    // Assert: the demo never freezes on a stale script.
    expect(step).toBe('restarted');
    expect(colorsOf(demo.frame)).toEqual(['white', 'white', 'white']);
  });
});
