import { DealingGameTestAPI } from '@test/builders/game-session/dealing-game-test-api';

describe('IPieceSource with GameEngine', () => {
  it('should_change_dealt_pieces_without_modifying_engine_when_piece_source_is_swapped', () => {
    // Given
    const fixed = new DealingGameTestAPI().givenThePieces(['p5', 'p6']);
    const random = new DealingGameTestAPI().givenARandomPool(
      ['p1', 'p2', 'p3', 'p4'],
      42,
    );

    // When
    fixed.whenPlaying([0, 0]);
    random.whenPlaying([0, 0], [1, 0]);

    // Then
    fixed.thenTheTrayIs(['p5']);
    random.thenTheTrayHas(2).thenEveryPieceComesFrom(['p1', 'p2', 'p3', 'p4']);
  });
});
