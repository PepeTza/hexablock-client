import { FitTrayFootprintTestAPI } from '@test/builders/ui-layout/fit-tray-footprint-test-api';

describe('HexaFit tray footprint', () => {
  let api: FitTrayFootprintTestAPI;

  beforeEach(() => {
    api = new FitTrayFootprintTestAPI();
  });

  it('should_center_the_footprint_on_the_average_of_the_cells_when_the_piece_is_asymmetric', () => {
    // Given
    api.givenAnAsymmetricPiece();

    // When
    api.whenTheFootprintIsMeasured();

    // Then
    api.thenTheCenterIsTheAverageOfTheCells();
  });

  it('should_cover_every_vertex_and_its_bevel_at_every_rotation_when_the_piece_is_asymmetric', () => {
    // Given
    api.givenAnAsymmetricPiece();

    // When
    api.whenTheFootprintIsMeasured();

    // Then
    api.thenEveryVertexAndItsBevelFitAtEveryRotation();
  });

  it('should_have_no_radius_when_the_piece_has_no_vertices', () => {
    // Given
    api.givenAPieceWithNoVertices();

    // When
    api.whenTheFootprintIsMeasured();

    // Then
    api.thenTheRadiusIsZero();
  });
});
