import type { DemoFactory } from '@adapters/presentation/demo/menu-demo-registry';
import { MENU_VARIANTS } from '@adapters/presentation/main-menu/menu-variants';

import {
  type PlayedDemo,
  playThrough,
} from '../demo-replay/demo-replay-test-api';
import { AppTestAPI } from './app-test-api';
import { THE_TEST_VARIANT, WiredAppMother } from './wired-app-mother';

/** What a demo did when it was played from a fresh player and again after its loop. */
interface DemoRuns {
  readonly first: PlayedDemo;
  readonly loop: string;
  readonly again: PlayedDemo;
  readonly other: PlayedDemo;
}

/**
 * Testing API: the variants the app registers and what each brings to the
 * menu and the game screens (#118, #241, RN-05). `given` records whether the
 * only variant registered has no demo; `when` wires the app and plays every
 * demo it registered; `then` checks the screens, the menu entries and the
 * demos.
 */
export class AppVariantsTestAPI extends AppTestAPI {
  private onlyAVariantWithoutADemo = false;
  private runs: readonly DemoRuns[] | undefined;

  /** The app registers a single level-based variant that has no demo. */
  givenAVariantIsRegisteredWithoutADemo(): this {
    this.onlyAVariantWithoutADemo = true;
    return this;
  }

  whenTheAppIsWired(): this {
    this.wireTheApp();
    return this;
  }

  /** Two players of each registered demo, and a second lap of the first one after its loop. */
  whenEachDemoIsPlayedTwice(): this {
    this.wireTheApp();
    this.runs = this.registeredDemos().map((demo) => {
      const player = demo();
      const first = playThrough(player);
      const loop = player.step();
      return {
        first,
        loop,
        again: playThrough(player),
        other: playThrough(demo()),
      };
    });
    return this;
  }

  /**
   * A variant registered without its screen or its menu entry, or a menu
   * entry without a registered variant, fails here (#241).
   */
  thenEveryVariantHasAScreenAndAMenuEntry(): this {
    const { services, registrations } = this.theApp();
    const menuGameIds = MENU_VARIANTS.map(({ gameId }) => gameId);
    const registeredGameIds = registrations.map(
      ({ factory }) => factory.gameId,
    );
    expect(registeredGameIds).not.toHaveLength(0);
    for (const gameId of registeredGameIds) {
      expect(services.gameScreens.screenFor(gameId)).toBeDefined();
      expect(menuGameIds).toContain(gameId);
    }
    for (const gameId of menuGameIds) {
      expect(registeredGameIds).toContain(gameId);
    }
    return this;
  }

  /** Each demo plays every move it lists, the same each time (RN-05). */
  thenEveryDemoReplaysTheSameStates(): this {
    const runs = this.theRuns();
    expect(runs).not.toHaveLength(0);
    for (const { first, loop, again, other } of runs) {
      expect(first.steps.every((step) => step === 'played')).toBe(true);
      expect(loop).toBe('restarted');
      expect(again.frames).toEqual(first.frames);
      expect(other.frames).toEqual(first.frames);
    }
    return this;
  }

  /** The menu shows exactly the registered demos. */
  thenTheMenuOffersExactlyTheRegisteredDemos(): this {
    const { services, registrations } = this.theApp();
    expect(registrations).not.toHaveLength(0);
    for (const { factory, demo } of registrations) {
      expect(services.menuDemos.demoFor(factory.gameId) !== undefined).toBe(
        demo !== undefined,
      );
    }
    return this;
  }

  thenTheCardKeepsItsPlaceholder(): this {
    expect(
      this.theApp().services.menuDemos.demoFor(THE_TEST_VARIANT),
    ).toBeUndefined();
    return this;
  }

  private wireTheApp(): void {
    this.wire(
      this.onlyAVariantWithoutADemo
        ? { variants: () => [WiredAppMother.aLevelBasedVariant()] }
        : {},
    );
  }

  /** Whatever demos the app registers. */
  private registeredDemos(): readonly DemoFactory[] {
    return this.theApp().registrations.flatMap(({ demo }) =>
      demo === undefined ? [] : [demo],
    );
  }

  private theRuns(): readonly DemoRuns[] {
    if (this.runs === undefined) {
      throw new Error(
        `${this.constructor.name}: call whenEachDemoIsPlayedTwice first`,
      );
    }
    return this.runs;
  }
}
