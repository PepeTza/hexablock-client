import type { Either } from '@application/common/either';
import type {
  SeedSettingsEntry,
  SeedSettingsError,
  SeedTarget,
} from '@application/ports/admin-seed-config-repository';
import {
  LoadSeedConfigsUseCase,
  SaveSeedConfigUseCase,
} from '@application/use-cases/seed-settings';
import type { SeedConfig } from '@domain/content/seed-config';
import type { GameId } from '@domain/progress/player-progress';

import { InMemoryAdminSeedConfigRepository } from './in-memory-admin-seed-config-repository';
import {
  SeedVariantMother,
  seedVariantOf,
  type SeedVariantKind,
} from './seed-variant-mother';

/** A game the app never registered. */
const UNKNOWN_GAME: GameId = 'unknown-game';

/**
 * Base of the two admin seed settings Testing APIs (CU-18): the game the
 * admin picks, from `SeedVariantMother` or one the app does not know, and
 * the server fake. The outcome keeps `SeedSettingsError`, so `then` reads its
 * `code` with its type: `tsc` fails if a use case widens it to `Error` (D-23).
 */
abstract class AdminSeedTestAPI<TValue> {
  protected gameId: GameId = SeedVariantMother.aVariantWithOneSeed().gameId;
  protected readonly server = new InMemoryAdminSeedConfigRepository();
  protected outcome: Either<SeedSettingsError, TValue> | undefined;

  givenAVariantWithOneSeed(): this {
    return this.picking('one-seed');
  }

  givenAVariantWithASeedPerLevel(): this {
    return this.picking('seed-per-level');
  }

  givenAVariantWithoutSeed(): this {
    return this.picking('no-seed');
  }

  givenAGameTheAppDoesNotKnow(): this {
    this.gameId = UNKNOWN_GAME;
    return this;
  }

  thenItIsRefusedAs(code: SeedSettingsError['code']): this {
    const error = this.theOutcome().fold(
      (refusal) => refusal,
      () => null,
    );
    expect(error?.code).toBe(code);
    return this;
  }

  protected theOutcome(): Either<SeedSettingsError, TValue> {
    if (this.outcome === undefined) {
      throw new Error(`${this.constructor.name}: call a when method first`);
    }
    return this.outcome;
  }

  private picking(kind: SeedVariantKind): this {
    this.gameId = seedVariantOf(kind).gameId;
    return this;
  }
}

/**
 * Testing API: the admin saves a seed configuration. `when` saves a fixed or
 * random seed, for the variant or for a level, with `SaveSeedConfigUseCase`;
 * `then` checks what the server saved and the refusals.
 */
export class SaveSeedConfigTestAPI extends AdminSeedTestAPI<void> {
  givenTheServerDeniesSaving(): this {
    this.server.denySavingWith('forbidden');
    return this;
  }

  async whenTheAdminSavesAFixedSeed(
    value: number,
    levelId?: string,
  ): Promise<this> {
    return this.saving({ mode: 'fixed', value }, levelId);
  }

  async whenTheAdminSavesARandomSeed(levelId?: string): Promise<this> {
    return this.saving({ mode: 'random' }, levelId);
  }

  thenTheServerSavedTheFixedSeed(value: number, levelId?: string): this {
    this.theOutcome();
    expect(this.server.saved()).toEqual([
      { target: this.target(levelId), config: { mode: 'fixed', value } },
    ]);
    return this;
  }

  thenNothingIsSaved(): this {
    this.theOutcome();
    expect(this.server.saved()).toEqual([]);
    return this;
  }

  private async saving(config: SeedConfig, levelId?: string): Promise<this> {
    const useCase = new SaveSeedConfigUseCase(
      this.server,
      SeedVariantMother.theVariants(),
    );
    this.outcome = await useCase.execute({
      target: this.target(levelId),
      config,
    });
    return this;
  }

  private target(levelId: string | undefined): SeedTarget {
    return levelId === undefined
      ? { gameId: this.gameId }
      : { gameId: this.gameId, levelId };
  }
}

/**
 * Testing API: the admin opens the seed settings of a game. The server fake
 * holds one configuration for every game; `when` loads the chosen game's
 * with `LoadSeedConfigsUseCase`; `then` checks what is returned and whether
 * the server was asked.
 */
export class LoadSeedConfigsTestAPI extends AdminSeedTestAPI<
  readonly SeedSettingsEntry[]
> {
  async whenTheAdminOpensTheSeedSettings(): Promise<this> {
    [
      ...SeedVariantMother.theVariants().map(({ gameId }) => gameId),
      UNKNOWN_GAME,
    ].forEach((gameId) => this.server.holding(gameId, entriesOf(gameId)));
    const useCase = new LoadSeedConfigsUseCase(
      this.server,
      SeedVariantMother.theVariants(),
    );
    this.outcome = await useCase.execute({ gameId: this.gameId });
    return this;
  }

  thenTheConfigsOfThatGameAreReturned(): this {
    const entries = this.theOutcome().fold(
      (error) => {
        throw error;
      },
      (values) => values,
    );
    expect(entries).toEqual(entriesOf(this.gameId));
    return this;
  }

  thenTheServerIsNotAsked(): this {
    this.theOutcome();
    expect(this.server.gamesAskedFor()).toEqual([]);
    return this;
  }
}

/** The configuration the server holds for a game: random, for one level. */
function entriesOf(gameId: GameId): readonly SeedSettingsEntry[] {
  return [{ levelId: `${gameId}-level`, config: { mode: 'random' } }];
}
