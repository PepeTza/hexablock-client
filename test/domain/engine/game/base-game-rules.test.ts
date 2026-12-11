import { GameRulesTestAPI } from '@test/builders/game-session/game-rules-test-api';

describe('BaseGameRules', () => {
  it('should_call_steps_in_order_when_playing', () => {
    // Given
    const api = new GameRulesTestAPI();

    // When
    api.whenTheStepRecordingRulesPlay();

    // Then: Template Method.
    api.thenTheStepsAre([
      'validate',
      'apply',
      'resolve',
      'score',
      'evaluateEnd',
    ]);
  });
});
