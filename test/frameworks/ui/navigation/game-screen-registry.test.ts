import {
  type GameScreen,
  GameScreenRegistry,
} from '@frameworks/ui/navigation/game-screen-registry';

/** A stand-in game screen: the registry never renders it. */
const aGameScreen = (): GameScreen => () => null;

describe('GameScreenRegistry', () => {
  it('should_return_the_registered_screen_when_its_game_is_asked_for', () => {
    // Arrange
    const registry = new GameScreenRegistry();
    const questScreen = aGameScreen();
    registry.register('hexa-quest', questScreen);
    registry.register('hexa-paint', aGameScreen());

    // Act
    const screen = registry.screenFor('hexa-quest');

    // Assert
    expect(screen).toBe(questScreen);
  });

  it('should_return_no_screen_when_the_game_has_none_registered', () => {
    // Arrange
    const registry = new GameScreenRegistry();
    registry.register('hexa-quest', aGameScreen());

    // Act
    const screen = registry.screenFor('hexa-paint');

    // Assert: the Variant route shows "coming soon" instead.
    expect(screen).toBeUndefined();
  });

  it('should_reject_a_second_screen_when_the_game_already_has_one', () => {
    // Arrange
    const registry = new GameScreenRegistry();
    const first = aGameScreen();
    registry.register('hexa-quest', first);

    // Act
    const registerAgain = () => registry.register('hexa-quest', aGameScreen());

    // Assert
    expect(registerAgain).toThrow(RangeError);
    expect(registry.screenFor('hexa-quest')).toBe(first);
  });
});
