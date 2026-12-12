import { ChipTowerTestAPI } from '@test/builders/board-drawing/chip-tower-test-api';

describe('chipTowerLayers', () => {
  let api: ChipTowerTestAPI;

  beforeEach(() => {
    api = new ChipTowerTestAPI();
  });

  it('should_raise_each_layer_one_step_above_the_one_below_when_the_stack_is_short', () => {
    // Given
    api.givenACellOfSize(20).givenAStackOf(3);

    // When
    api.whenTheTowerIsLaidOut();

    // Then: one step is 0.13 of the cell size.
    api.thenEachLayerRisesBy(2.6).thenTheBottomChipSitsOnTheCell();
  });

  it('should_place_the_chip_on_the_cell_when_the_stack_has_one_chip', () => {
    // Given
    api.givenACellOfSize(20).givenAStackOf(1);

    // When
    api.whenTheTowerIsLaidOut();

    // Then
    api.thenTheLayersAre(0);
  });

  it('should_keep_the_chip_on_the_cell_when_the_cell_size_is_not_measured_yet', () => {
    // Given: a view reports size 0 before its first layout.
    api.givenACellOfSize(0).givenAStackOf(1);

    // When
    api.whenTheTowerIsLaidOut();

    // Then
    api.thenTheLayersAre(0);
  });

  it('should_keep_the_tower_within_its_maximum_height_when_the_stack_is_tall', () => {
    // Given
    api.givenACellOfSize(20).givenAStackOf(30);

    // When
    api.whenTheTowerIsLaidOut();

    // Then: at most 0.9 of the cell size, shared by the 29 steps.
    api.thenTheTowerIsAtMost(18).thenEachLayerRisesBy(18 / 29);
  });

  it('should_reserve_exactly_the_rise_of_the_tallest_tower_when_asked_for_headroom', () => {
    // Given: 100 chips are far past the height cap, so the tower rises as
    // high as any tower can.
    api.givenACellOfSize(20).givenAStackOf(100);

    // When
    api.whenTheTowerIsLaidOut();

    // Then
    api.thenTheHeadroomCoversTheTower();
  });

  it('should_return_no_layers_when_the_stack_is_empty', () => {
    // Given
    api.givenACellOfSize(20).givenAStackOf(0);

    // When
    api.whenTheTowerIsLaidOut();

    // Then
    api.thenThereAreNoLayers();
  });
});
