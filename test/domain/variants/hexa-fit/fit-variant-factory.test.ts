import { FIT_DEMO_ID, FIT_DEMO_LEVEL } from '@frameworks/fit-demo';
import { createHexFitLevelValidator } from '@domain/variants/hexa-fit/hex-fit-level-validator';
import { emptyProgress } from '@domain/progress/player-progress';
import {
  A_FIT_SPEC,
  A_SECOND_FIT_SPEC,
  A_THIRD_FIT_SPEC,
  aFitLevel,
  cell,
  FitVariantFactoryTestBuilder,
} from '@test/builders/fit-variant-factory-test-builder';

describe('FitVariantFactory', () => {
  it('should_start_engine_with_level_figure_and_pieces_when_spec_is_valid', () => {
    // Arrange
    const builder = new FitVariantFactoryTestBuilder();
    const level = aFitLevel(1, A_SECOND_FIT_SPEC);

    // Act
    const game = builder.whenTheLevelStarts(level);

    // Assert: board cells and pending pieces match the level spec, not the demo.
    expect(game.board.shape.size).toBe(4);
    expect(game.board.contains(cell(1, -1))).toBe(true);
    expect(game.board.contains(cell(0, 0))).toBe(true);
    expect(game.state.pendingPieces.map(({ piece }) => piece.shape.id)).toEqual(
      ['p3-01', 'p1-01'],
    );
  });

  it('should_reject_level_when_spec_is_invalid_or_missing', () => {
    // Arrange
    const builder = new FitVariantFactoryTestBuilder();
    const broken = aFitLevel(1, { ...A_FIT_SPEC, pieces: [] });

    // Act
    const start = () => builder.whenTheLevelStarts(broken);

    // Assert
    expect(start).toThrow(
      new RangeError(
        'Hexa Fit level fit-01 is invalid: spec.pieces: Expected a non-empty array',
      ),
    );
  });

  it.each([
    { score: 499, expectedStars: 1 },
    { score: 500, expectedStars: 2 },
    { score: 800, expectedStars: 3 },
  ])(
    'should_award_$expectedStars_stars_when_score_is_$score',
    ({ score, expectedStars }) => {
      // Arrange
      const builder = new FitVariantFactoryTestBuilder().givenTheBundledLevels(
        aFitLevel(1, A_FIT_SPEC),
      );

      // Act
      const outcome = builder.whenALevelFinishes('fit-01', score);

      // Assert
      expect(outcome.stars).toBe(expectedStars);
    },
  );

  it('should_unlock_next_level_by_order_when_level_completed_first_time', () => {
    // Arrange: bundled levels supplied out of order to verify order sorting.
    const builder = new FitVariantFactoryTestBuilder().givenTheBundledLevels(
      aFitLevel(3, A_THIRD_FIT_SPEC),
      aFitLevel(1, A_FIT_SPEC),
      aFitLevel(2, A_SECOND_FIT_SPEC),
    );

    // Act
    const afterFirst = builder.whenALevelFinishes('fit-01', 900);
    const afterSecond = builder.whenALevelFinishes('fit-02', 900);
    const afterLast = builder.whenALevelFinishes('fit-03', 900);

    // Assert
    expect(afterFirst.unlockedLevelId).toBe('fit-02');
    expect(afterSecond.unlockedLevelId).toBe('fit-03');
    expect(afterLast.unlockedLevelId).toBeNull();
  });

  it('should_not_reunlock_next_level_when_level_is_replayed', () => {
    // Arrange
    const builder = new FitVariantFactoryTestBuilder().givenTheBundledLevels(
      aFitLevel(1, A_FIT_SPEC),
      aFitLevel(2, A_SECOND_FIT_SPEC),
    );
    const initialProgress = {
      ...emptyProgress('hexa-fit'),
      levels: {
        'fit-01': { completed: true, bestScore: 600, stars: 2 },
      },
    };

    // Act
    const replay = builder.whenALevelFinishes('fit-01', 900, initialProgress);

    // Assert
    expect(replay.unlockedLevelId).toBeNull();
    expect(replay.isNewRecord).toBe(true);
    expect(replay.stars).toBe(3);
  });

  it('should_evaluate_rewards_for_downloaded_level_when_not_in_bundled_list', () => {
    // Arrange: only level 1 is bundled; a downloaded level 2 starts dynamically.
    const factory = new FitVariantFactoryTestBuilder()
      .givenTheBundledLevels(aFitLevel(1, A_FIT_SPEC))
      .build();
    const downloaded = aFitLevel(
      2,
      {
        ...A_SECOND_FIT_SPEC,
        starThresholds: { twoStars: 400, threeStars: 750 },
      },
      'fit-server-02',
    );
    factory.createEngine({ seed: null, level: downloaded });

    // Act
    const outcome = new FitVariantFactoryTestBuilder().whenALevelFinishes(
      'fit-server-02',
      750,
      emptyProgress('hexa-fit'),
      factory,
    );

    // Assert
    expect(outcome.stars).toBe(3);
    expect(outcome.unlockedLevelId).toBeNull();
  });

  it('should_validate_fit_demo_level_spec_when_checked_with_hex_validator', () => {
    // Arrange
    const validator = createHexFitLevelValidator();

    // Act
    const result = validator.validate(FIT_DEMO_LEVEL);
    const factory = new FitVariantFactoryTestBuilder()
      .givenTheBundledLevels(FIT_DEMO_LEVEL)
      .build();

    // Assert
    expect(result.valid).toBe(true);
    expect(factory.readLevel(FIT_DEMO_LEVEL).figure.size).toBe(3);
    expect(FIT_DEMO_LEVEL.id).toBe(FIT_DEMO_ID);
  });
});
