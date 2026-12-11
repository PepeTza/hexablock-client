import { PieceCatalogTestAPI } from '@test/builders/piece-catalog/piece-catalog-test-api';

// The catalog has no two shapes that are the same turned (PieceCatalog
// rejects them). There are exactly 1, 1, 3 and 10 shapes of 1 to 4 cells when
// mirror images count apart (OEIS A006534, https://oeis.org/A006534), so
// having those counts proves that every one of them is in the catalog.
describe('hex piece catalog', () => {
  it('should_have_1_1_3_10_shapes_when_sizes_are_1_to_4', () => {
    // Given
    const api = new PieceCatalogTestAPI().givenTheBundledHexCatalog();

    // When
    api.whenCountingShapesOfSizes(1, 2, 3, 4);

    // Then
    api.thenShapeCountsAre([1, 1, 3, 10]);
  });

  it('should_have_6_shapes_when_size_is_5', () => {
    // Given
    const api = new PieceCatalogTestAPI().givenTheBundledHexCatalog();

    // When
    api.whenCountingShapesOfSizes(5);

    // Then
    api.thenShapeCountsAre([6]);
  });

  it('should_contain_21_shapes_when_bundled_hex_catalog_is_loaded', () => {
    // Given
    const api = new PieceCatalogTestAPI().givenTheBundledHexCatalog();

    // When
    api.whenBuildingTheCatalog();

    // Then
    api.thenTotalShapeCountIs(21).thenCatalogContains('p5-22');
  });
});
