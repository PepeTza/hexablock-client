import { DealingGameTestAPI } from '@test/builders/game-session/dealing-game-test-api';
import { PieceSourceTestAPI } from '@test/builders/piece-source/piece-source-test-api';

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

describe('FixedPieceSource', () => {
  it('should_return_pieces_in_order_when_pieces_remain', () => {
    // Given
    const api = new PieceSourceTestAPI().givenAFixedList(['p1-01', 'p2-01']);

    // When
    api.whenDrawingOneByOne(2);

    // Then
    api
      .thenHasMoreBefore(true)
      .thenStepsAre(['p1-01', 'p2-01'])
      .thenHasMoreAfter(false);
  });

  it('should_return_null_when_source_is_exhausted', () => {
    // Given
    const api = new PieceSourceTestAPI()
      .givenAFixedList(['p1-01', 'p2-01'])
      .givenItemsWereAlreadyDrawn(2);

    // When
    api.whenDrawingOneByOne(1);

    // Then
    api.thenStepsAre([null]).thenHasMoreAfter(false);
  });

  it('should_draw_up_to_remaining_pieces_when_count_exceeds_available', () => {
    // Given
    const api = new PieceSourceTestAPI()
      .givenAFixedList([10, 20, 30])
      .givenItemsWereAlreadyDrawn(1);

    // When
    api.whenDrawingThenDrawingAgain(5, 2);

    // Then
    api.thenDrawnIs([20, 30]).thenSecondDrawIs([]).thenHasMoreAfter(false);
  });

  it.each([
    ['negative', -1],
    ['fractional', 1.5],
    ['NaN', Number.NaN],
  ] as const)('should_throw_when_draw_count_is_%s', (_caseName, count) => {
    // Given
    const api = new PieceSourceTestAPI().givenAFixedList(['a', 'b']);

    // When
    api.whenDrawing(count);

    // Then
    api.thenItIsRefusedWith(RangeError);
  });

  it('should_not_be_affected_when_the_input_array_is_mutated_externally', () => {
    // Given
    const api = new PieceSourceTestAPI()
      .givenAFixedList(['a', 'b'])
      .givenTheInputListIsMutatedAfterCreation();

    // When
    api.whenDrawing(5);

    // Then
    api.thenDrawnIs(['a', 'b']);
  });

  it('should_preserve_the_current_position_independently_when_cloned', () => {
    // Given
    const api = new PieceSourceTestAPI()
      .givenAFixedList(['a', 'b', 'c'])
      .givenItemsWereAlreadyDrawn(1);

    // When
    api.whenCloningAndDrawingFromBoth(2);

    // Then
    api.thenSecondDrawIs(['b', 'c']).thenDrawnIs(['b', 'c']);
  });
});

describe('RandomPieceSource', () => {
  it('should_produce_identical_piece_sequences_when_using_the_same_seed', () => {
    // Given
    const api = new PieceSourceTestAPI()
      .givenARandomPool(['p1-01', 'p2-01', 'p3-01', 'p4-01'])
      .givenTwoSeeds(42, 42);

    // When
    api.whenTwoSourcesDraw(20);

    // Then
    api.thenBothSequencesMatch().thenDrawnHasVariety();
  });

  it('should_produce_different_sequences_when_given_different_seeds', () => {
    // Given
    const api = new PieceSourceTestAPI()
      .givenARandomPool(['p1-01', 'p2-01', 'p3-01', 'p4-01'])
      .givenTwoSeeds(42, 43);

    // When
    api.whenTwoSourcesDraw(20);

    // Then
    api.thenSequencesDiffer();
  });

  it('should_produce_varied_sequence_when_seed_is_zero', () => {
    // Given
    const api = new PieceSourceTestAPI().givenARandomPool(
      ['p1-01', 'p2-01', 'p3-01', 'p4-01'],
      0,
    );

    // When
    api.whenDrawing(20);

    // Then
    api.thenDrawnHasVariety();
  });

  it.each([
    ['fractional', 1.5],
    ['NaN', Number.NaN],
    ['Infinity', Number.POSITIVE_INFINITY],
  ] as const)('should_throw_when_seed_is_%s', (_caseName, seed) => {
    // Given
    const api = new PieceSourceTestAPI().givenARandomPool(['a', 'b'], seed);

    // When
    api.whenCreatingTheSource();

    // Then
    api.thenItIsRefusedWith(RangeError);
  });

  it('should_return_empty_list_when_drawing_zero_pieces', () => {
    // Given
    const api = new PieceSourceTestAPI().givenARandomPool(['only'], 1);

    // When
    api.whenDrawing(0);

    // Then
    api.thenDrawnIs([]).thenHasMoreAfter(true);
  });

  it('should_draw_requested_count_when_drawing_from_random_source', () => {
    // Given
    const api = new PieceSourceTestAPI().givenARandomPool(['only'], 1);

    // When
    api.whenDrawing(3);

    // Then
    api.thenDrawnIs(['only', 'only', 'only']).thenHasMoreAfter(true);
  });

  it('should_favour_higher_weighted_pieces_when_created_with_weighted', () => {
    // Given
    const api = new PieceSourceTestAPI().givenAWeightedPool(
      [
        { item: 2, weight: 90 },
        { item: 4, weight: 10 },
      ],
      2048,
    );

    // When
    api.whenDrawing(1000);

    // Then
    api.thenCountOfItemIsBetween(2, 850, 950);
  });

  it.each([
    [
      'uniform_pool_is_empty',
      (api: PieceSourceTestAPI) => api.givenARandomPool([], 1),
    ],
    [
      'weighted_pool_is_empty',
      (api: PieceSourceTestAPI) => api.givenAWeightedPool([], 1),
    ],
    [
      'weight_is_zero',
      (api: PieceSourceTestAPI) =>
        api.givenAWeightedPool([{ item: 'a', weight: 0 }], 1),
    ],
    [
      'weight_is_negative',
      (api: PieceSourceTestAPI) =>
        api.givenAWeightedPool([{ item: 'a', weight: -1 }], 1),
    ],
    [
      'weight_is_infinite',
      (api: PieceSourceTestAPI) =>
        api.givenAWeightedPool(
          [{ item: 'a', weight: Number.POSITIVE_INFINITY }],
          1,
        ),
    ],
    [
      'weight_is_NaN',
      (api: PieceSourceTestAPI) =>
        api.givenAWeightedPool([{ item: 'a', weight: Number.NaN }], 1),
    ],
  ])('should_throw_when_%s', (_caseName, configure) => {
    // Given
    const api = configure(new PieceSourceTestAPI());

    // When
    api.whenCreatingTheSource();

    // Then
    api.thenItIsRefusedWith(RangeError);
  });

  it('should_produce_the_same_future_pieces_independently_when_cloned', () => {
    // Given
    const api = new PieceSourceTestAPI()
      .givenARandomPool(['a', 'b', 'c', 'd'], 77)
      .givenItemsWereAlreadyDrawn(3);

    // When
    api.whenCloningAndDrawingFromBoth(10);

    // Then
    api.thenBothSequencesMatch();
  });
});
