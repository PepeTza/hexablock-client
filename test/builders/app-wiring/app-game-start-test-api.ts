import type { LevelDefinition } from '@domain/content/level-definition';
import { FIT_LEVELS } from '@frameworks/fit-levels';
import { SORT_FACTORY, SORT_LEVELS } from '@frameworks/sort-levels';

import { InMemorySeedConfigRepository } from '../fakes/in-memory-seed-config-repository';
import { NOW } from '../auth-session/auth-session-mother';
import { AppTestAPI } from './app-test-api';

/** The unsigned 32-bit integer the clock draws at the moment every test lives at. */
const SEED_OF_THE_CLOCK = NOW >>> 0;

/** The bundled level that sits at `order`. */
function bundledAt(
  levels: readonly LevelDefinition[],
  order: number,
): LevelDefinition {
  const level = levels.find((each) => each.order === order);
  if (level === undefined)
    throw new Error(`No bundled level of order ${order}`);
  return level;
}

/**
 * Testing API: how the app starts a game (CU-01) through the composition
 * root. `given` records what the admin fixed; `when` starts a game the way
 * its screen does; `then` checks the seed, the refusal and what was logged.
 */
export class AppGameStartTestAPI extends AppTestAPI {
  private fixedSortSeed: number | undefined;
  private readingTheSeedsFails = false;
  private startedSeed: number | null | undefined;
  private refusal: Error | undefined;

  /** The admin fixed `seed` for the first Hexa Sort level. */
  givenTheAdminFixedTheSeedOfTheFirstSortLevel(seed: number): this {
    this.fixedSortSeed = seed;
    return this;
  }

  givenReadingTheSeedsFails(): this {
    this.readingTheSeedsFails = true;
    return this;
  }

  async whenALinesGameStarts(): Promise<this> {
    this.wire();
    await this.startLinesGame();
    this.startedSeed = this.seedLogged();
    return this;
  }

  async whenTheFirstSortLevelStarts(): Promise<this> {
    const first = bundledAt(SORT_LEVELS, 1);
    const seedConfigs = new InMemorySeedConfigRepository();
    if (this.fixedSortSeed !== undefined) {
      seedConfigs.set(
        { mode: 'fixed', value: this.fixedSortSeed },
        SORT_FACTORY.gameId,
        first.id,
      );
    }
    if (this.readingTheSeedsFails) {
      seedConfigs.failReadingWith(new Error('the database cannot be read'));
    }
    this.wire({ seedConfigs });
    this.startedSeed = (await this.startSortLevel(first)).view.seed;
    return this;
  }

  /** The seed `StartGame` logged for the game; a Lines view does not show it. */
  private seedLogged(): number | null | undefined {
    const [entry] = this.logger
      .entries()
      .filter(({ message }) => message === 'StartGame executed');
    const output = entry?.context?.output;
    return typeof output === 'object' &&
      output !== null &&
      'seed' in output &&
      (typeof output.seed === 'number' || output.seed === null)
      ? output.seed
      : undefined;
  }

  /** The player picks the second Fit level with the first one not completed. */
  async whenTheSecondFitLevelStartsLocked(): Promise<this> {
    this.wire();
    const started = await this.tryToStartFitLevel(bundledAt(FIT_LEVELS, 2).id);
    this.refusal = started.fold(
      (error) => error,
      () => undefined,
    );
    return this;
  }

  thenItStartedWithTheSeed(seed: number): this {
    expect(this.startedSeed).toBe(seed);
    return this;
  }

  thenItStartedWithTheSeedOfTheClock(): this {
    return this.thenItStartedWithTheSeed(SEED_OF_THE_CLOCK);
  }

  /** `StartGame` was logged once, with the game, no level and the seed it started with. */
  thenTheLogShowsAStartedLinesGameWithItsSeed(): this {
    const started = this.logger
      .entries()
      .filter(({ message }) => message === 'StartGame executed');
    expect(started).toHaveLength(1);
    expect(started[0]?.context).toMatchObject({
      useCase: 'StartGame',
      output: {
        gameId: 'hexa-lines',
        levelId: null,
        seed: SEED_OF_THE_CLOCK,
      },
    });
    return this;
  }

  /** The lookup failed and its aspect logged it, yet the game started. */
  thenTheFailedSeedLookupWasLoggedAndTheGameStarted(): this {
    expect(this.startedSeed).not.toBeNull();
    expect(
      this.logger
        .entries()
        .some(
          ({ level, message }) =>
            level === 'error' && message === 'LoadFixedSeed failed',
        ),
    ).toBe(true);
    return this;
  }

  /** The start was refused as locked: it said so, logged the failure and built no game. */
  thenTheStartWasRefusedAsLocked(): this {
    expect(this.refusal?.message).toMatch(/locked/);
    const messages = this.logger.entries().map(({ message }) => message);
    expect(messages).toContain('StartGame failed');
    expect(messages).not.toContain('StartGame executed');
    return this;
  }
}
