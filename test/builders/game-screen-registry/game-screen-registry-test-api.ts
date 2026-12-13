import {
  type GameScreen,
  GameScreenRegistry,
} from '@frameworks/ui/navigation/game-screen-registry';

import { GameScreenMother } from './game-screen-mother';

/** Two games of the suite; `GameId` is a plain string with no constants. */
const A_GAME = 'hexa-quest';
const ANOTHER_GAME = 'hexa-paint';

/**
 * Testing API: the registry that maps a game to its screen
 * (`GameScreenRegistry`). `given` records which games have a screen;
 * `when` registers them and asks or registers again; `then` checks the
 * screen found or the refusal.
 */
export class GameScreenRegistryTestAPI {
  private games: string[] = [];
  private registry: GameScreenRegistry | undefined;
  private firstScreen: GameScreen | undefined;
  private found: GameScreen | undefined;
  private failure: unknown;

  givenAScreenForOneGame(): this {
    this.games = [A_GAME];
    return this;
  }

  givenAScreenForEachOfTwoGames(): this {
    this.games = [A_GAME, ANOTHER_GAME];
    return this;
  }

  whenTheScreenOfTheFirstGameIsAskedFor(): this {
    this.registerAll();
    this.found = this.registered().screenFor(A_GAME);
    return this;
  }

  whenTheScreenOfAGameWithoutOneIsAskedFor(): this {
    this.registerAll();
    this.found = this.registered().screenFor(ANOTHER_GAME);
    return this;
  }

  whenASecondScreenIsRegisteredForThatGame(): this {
    this.registerAll();
    try {
      this.registered().register(A_GAME, GameScreenMother.aGameScreen());
    } catch (error) {
      this.failure = error;
    }
    this.found = this.registered().screenFor(A_GAME);
    return this;
  }

  thenTheScreenIsTheOneOfTheFirstGame(): this {
    expect(this.found).toBe(this.firstScreen);
    expect(this.found).toBeDefined();
    return this;
  }

  thenThereIsNoScreen(): this {
    expect(this.found).toBeUndefined();
    return this;
  }

  thenTheRegistrationIsRejected(): this {
    expect(this.failure).toBeInstanceOf(RangeError);
    return this;
  }

  thenTheFirstScreenRemains(): this {
    expect(this.found).toBe(this.firstScreen);
    return this;
  }

  private registerAll(): void {
    this.registry = new GameScreenRegistry();
    this.games.forEach((game, index) => {
      const screen = GameScreenMother.aGameScreen();
      if (index === 0) this.firstScreen = screen;
      this.registry?.register(game, screen);
    });
  }

  private registered(): GameScreenRegistry {
    if (this.registry === undefined) {
      throw new Error('GameScreenRegistryTestAPI: call a when first');
    }
    return this.registry;
  }
}
