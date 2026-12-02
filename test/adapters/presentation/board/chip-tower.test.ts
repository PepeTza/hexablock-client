import { ChipTowerTestBuilder } from '@test/builders/chip-tower-test-builder';

describe('chipTowerLayers', () => {
  it('should_raise_each_layer_one_step_above_the_one_below_when_the_stack_is_short', () => {
    // Arrange
    const tower = new ChipTowerTestBuilder()
      .givenACellOfSize(20)
      .givenAStackOf(3);

    // Act
    tower.whenTheTowerIsLaidOut();

    // Assert: one step is 0.13 of the cell size.
    tower.thenEachLayerRisesBy(2.6);
    tower.thenTheBottomChipSitsOnTheCell();
  });

  it('should_place_the_chip_on_the_cell_when_the_stack_has_one_chip', () => {
    // Arrange
    const tower = new ChipTowerTestBuilder()
      .givenACellOfSize(20)
      .givenAStackOf(1);

    // Act
    tower.whenTheTowerIsLaidOut();

    // Assert
    tower.thenTheLayersAre([0]);
  });

  it('should_keep_the_chip_on_the_cell_when_the_cell_size_is_not_measured_yet', () => {
    // Arrange: a view reports size 0 before its first layout.
    const tower = new ChipTowerTestBuilder()
      .givenACellOfSize(0)
      .givenAStackOf(1);

    // Act
    tower.whenTheTowerIsLaidOut();

    // Assert
    tower.thenTheLayersAre([0]);
  });

  it('should_keep_the_tower_within_its_maximum_height_when_the_stack_is_tall', () => {
    // Arrange
    const tower = new ChipTowerTestBuilder()
      .givenACellOfSize(20)
      .givenAStackOf(30);

    // Act
    tower.whenTheTowerIsLaidOut();

    // Assert: at most 0.9 of the cell size, shared by the 29 steps.
    tower.thenTheTowerIsAtMost(18);
    tower.thenEachLayerRisesBy(18 / 29);
  });

  it('should_reserve_exactly_the_rise_of_the_tallest_tower_when_asked_for_headroom', () => {
    // Arrange: 100 chips are far past the height cap, so the tower rises
    // as high as any tower can.
    const tower = new ChipTowerTestBuilder()
      .givenACellOfSize(20)
      .givenAStackOf(100);

    // Act
    tower.whenTheTowerIsLaidOut();

    // Assert
    tower.thenTheHeadroomCoversTheTower();
  });

  it('should_return_no_layers_when_the_stack_is_empty', () => {
    // Arrange
    const tower = new ChipTowerTestBuilder()
      .givenACellOfSize(20)
      .givenAStackOf(0);

    // Act
    tower.whenTheTowerIsLaidOut();

    // Assert
    tower.thenThereAreNoLayers();
  });
});
