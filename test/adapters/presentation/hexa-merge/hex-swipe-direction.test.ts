import {
  type DirectionName,
  HexSwipeTestAPI,
} from '@test/builders/board-drawing/hex-swipe-test-api';

describe('resolveHexSwipeDirection', () => {
  let api: HexSwipeTestAPI;

  beforeEach(() => {
    api = new HexSwipeTestAPI();
  });

  it.each<[number, DirectionName]>([
    [0, 'EAST'],
    [25, 'EAST'],
    [-25, 'EAST'],
    [60, 'SOUTH_EAST'],
    [85, 'SOUTH_EAST'],
    [120, 'SOUTH_WEST'],
    [145, 'SOUTH_WEST'],
    [180, 'WEST'],
    [-160, 'WEST'],
    [-120, 'NORTH_WEST'],
    [-95, 'NORTH_WEST'],
    [-60, 'NORTH_EAST'],
    [-35, 'NORTH_EAST'],
  ])(
    'should_map_the_sixty_degree_sector_to_its_hex_direction_when_the_swipe_is_at_%i_degrees',
    (angle, direction) => {
      // Given (D-21): a swipe longer than the minimum.

      // When
      api.whenThePlayerSwipesAt(angle);

      // Then
      api.thenTheDirectionIs(direction);
    },
  );

  it('should_return_null_when_swipe_distance_is_below_minimum_threshold', () => {
    // Given: the default minimum.

    // When
    api.whenThePlayerDragsJustShortOfTheMinimum();

    // Then
    api.thenNoDirectionIsChosen();
  });

  it('should_return_null_when_the_pointer_does_not_move', () => {
    // Given: the default minimum.

    // When
    api.whenThePlayerDragsBy(0, 0);

    // Then
    api.thenNoDirectionIsChosen();
  });

  it('should_return_null_when_the_swipe_is_shorter_than_a_custom_minimum', () => {
    // Given
    api.givenAMinimumDistanceOf(60);

    // When
    api.whenThePlayerDragsBy(50, 0);

    // Then
    api.thenNoDirectionIsChosen();
  });

  it('should_choose_a_direction_when_the_swipe_reaches_a_custom_minimum', () => {
    // Given
    api.givenAMinimumDistanceOf(60);

    // When
    api.whenThePlayerDragsBy(60, 0);

    // Then
    api.thenTheDirectionIs('EAST');
  });

  it.each([0, Number.NaN])(
    'should_refuse_the_swipe_when_the_minimum_distance_is_%s',
    (minimum) => {
      // Given: a screen configured with no usable minimum.
      api.givenAMinimumDistanceOf(minimum);

      // When
      api.whenThePlayerDragsBy(80, 0);

      // Then
      api.thenItIsRefusedWith(RangeError);
    },
  );

  it('should_return_null_when_the_drag_is_not_a_finite_number', () => {
    // Given: the default minimum.

    // When
    api.whenThePlayerDragsBy(Number.POSITIVE_INFINITY, 0);

    // Then
    api.thenNoDirectionIsChosen();
  });
});
