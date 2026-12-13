import { LevelMapLayoutTestAPI } from '@test/builders/ui-layout/level-map-layout-test-api';

describe('buildZigzagLevelMap', () => {
  let api: LevelMapLayoutTestAPI;

  beforeEach(() => {
    api = new LevelMapLayoutTestAPI();
  });

  it('should_return_empty_nodes_and_segments_when_count_is_zero', () => {
    // Given
    api.givenALevelCount(0);

    // When
    api.whenTheMapIsLaidOut();

    // Then
    api.thenThereAreNoNodesNorSegments();
  });

  it('should_center_single_node_and_emit_no_segments_when_count_is_one', () => {
    // Given
    api.givenALevelCount(1);

    // When
    api.whenTheMapIsLaidOut();

    // Then
    api.thenTheNodeIsCenteredWithNoSegments();
  });

  it('should_alternate_nodes_left_and_right_when_there_are_several_levels', () => {
    // Given
    api.givenALevelCount(6);

    // When
    api.whenTheMapIsLaidOut();

    // Then
    api.thenNodesZigzagAroundTheFirstOne();
  });

  it('should_climb_from_bottom_to_top_when_levels_follow_each_other', () => {
    // Given
    api.givenALevelCount(6);

    // When
    api.whenTheMapIsLaidOut();

    // Then
    api.thenEachLevelIsHigherThanThePrevious();
  });

  it('should_keep_every_node_inside_the_map_when_there_are_several_levels', () => {
    // Given
    api.givenALevelCount(6);

    // When
    api.whenTheMapIsLaidOut();

    // Then
    api.thenEveryNodeStaysInsideTheMap();
  });

  it('should_join_each_level_to_the_next_with_a_segment_when_there_are_several_levels', () => {
    // Given
    api.givenALevelCount(6);

    // When
    api.whenTheMapIsLaidOut();

    // Then
    api.thenEachLevelJoinsTheNext();
  });

  it('should_fit_the_portrait_budget_when_the_map_holds_the_bundled_levels', () => {
    // Given
    api.givenTheBundledLevels();

    // When
    api.whenTheMapIsLaidOut();

    // Then
    api.thenTheMapFitsThePortraitBudget();
  });
});
