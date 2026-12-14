import { LanguageTexts } from '@adapters/presentation/i18n/text-source';
import { MainMenuPresenter } from '@adapters/presentation/main-menu/main-menu-presenter';
import type {
  MainMenuViewModel,
  MenuVariantEntry,
  MenuVariantItem,
} from '@adapters/presentation/main-menu/main-menu-view-model';
import {
  type LoadProgressSummaryInput,
  LoadProgressSummaryUseCase,
  type ProgressSummary,
} from '@application/use-cases/load-progress-summary';
import type { AsyncCommandService } from '@application/use-cases/use-case';
import type { GameId, PlayerProgress } from '@domain/progress/player-progress';

import { InMemoryProgressRepository } from '../fakes/in-memory-progress-repository';
import { PlayerProgressMother } from '../player-progress/player-progress-mother';
import { aFailingUseCase, type UseCaseFailure } from './failing-use-case';
import { RecordedMenu } from './recorded-menu';

/**
 * Testing API: the main menu's presenter (HU01, RNF-01). `given` records the
 * menu's entries (the app's own `MENU_VARIANTS` or the test's), each
 * variant's saved high score or completed levels, and how loading the
 * progress fails; `when` builds the entries with `MenuEntryMother`, saves
 * that progress, built with `PlayerProgressMother`, in the repository fake
 * and loads the menu, in
 * English, through the real `LoadProgressSummaryUseCase`; `then` checks the
 * menu shown.
 */
export class MainMenuPresenterTestAPI {
  private readonly menu = new RecordedMenu();
  private readonly highScores = new Map<GameId, number>();
  private readonly completedLevels = new Map<GameId, number>();
  private entries: readonly MenuVariantEntry[] = [];
  private failure: UseCaseFailure | null = null;
  private viewModel: MainMenuViewModel | undefined;

  // GIVEN
  /** The app's own menu, whatever it holds today. */
  givenTheAppMenu(): this {
    this.menu.addTheAppMenu();
    return this;
  }

  givenAHighScoreVariant(gameId: GameId, name: string): this {
    this.menu.add('high-score', gameId, name);
    return this;
  }

  givenALevelBasedVariant(gameId: GameId, name: string): this {
    this.menu.add('levels', gameId, name);
    return this;
  }

  givenTheHighScoreOf(gameId: GameId, highScore: number): this {
    this.highScores.set(gameId, highScore);
    return this;
  }

  givenTheLevelsCompletedIn(gameId: GameId, completed: number): this {
    this.completedLevels.set(gameId, completed);
    return this;
  }

  givenLoadingTheProgressFails(failure: UseCaseFailure): this {
    this.failure = failure;
    return this;
  }

  // WHEN
  async whenTheMenuLoads(): Promise<this> {
    this.entries = this.menu.build();
    this.viewModel = await new MainMenuPresenter(
      this.theSummaries(),
      this.entries,
      new LanguageTexts('en'),
    ).load();
    return this;
  }

  // THEN
  thenTheTitleIs(title: string): this {
    expect(this.theMenu().title).toBe(title);
    return this;
  }

  thenTheVariantsAreListedAs(...gameIds: GameId[]): this {
    expect(this.theMenu().variants.map(({ gameId }) => gameId)).toEqual(
      gameIds,
    );
    return this;
  }

  thenTheVariantsAre(...variants: MenuVariantItem[]): this {
    expect(this.theMenu().variants).toEqual(variants);
    return this;
  }

  /** Every entry of the menu, in order, with no progress label. */
  thenEveryVariantIsListedWithoutProgress(): this {
    expect(this.theMenu().variants).toEqual(
      this.entries.map(({ gameId, name }) => ({
        gameId,
        name,
        progressLabel: null,
      })),
    );
    return this;
  }

  /** One item per entry, the last one being `variant`. */
  thenTheLastOfAllVariantsIs(variant: MenuVariantItem): this {
    expect(this.theMenu().variants).toHaveLength(this.entries.length);
    expect(this.theMenu().variants.at(-1)).toEqual(variant);
    return this;
  }

  private theSummaries(): AsyncCommandService<
    LoadProgressSummaryInput,
    readonly ProgressSummary[]
  > {
    if (this.failure !== null) return aFailingUseCase(this.failure);
    const progress = new InMemoryProgressRepository();
    this.theSavedProgress().forEach((each) => progress.holding(each));
    return new LoadProgressSummaryUseCase({
      progress,
      levels: {
        findByGame: (gameId) =>
          Promise.resolve(
            Array.from(
              { length: this.completedLevels.get(gameId) ?? 0 },
              (_, i) => ({ gameId, id: `${gameId}-${i + 1}`, order: i + 1 }),
            ),
          ),
      },
    });
  }

  private theSavedProgress(): PlayerProgress[] {
    const endless = [...this.highScores].map(([gameId, highScore]) =>
      PlayerProgressMother.aPlayerProgress({ gameId, highScore }),
    );
    const levelBased = [...this.completedLevels].map(([gameId, completed]) =>
      PlayerProgressMother.withTheLevels(
        Array.from({ length: completed }, (_, index) => ({
          id: `${gameId}-${index + 1}`,
          completed: true,
          bestScore: 400,
          stars: 0,
        })),
        { gameId },
      ),
    );
    return [...endless, ...levelBased];
  }

  private theMenu(): MainMenuViewModel {
    expect(this.viewModel).toBeDefined();
    if (this.viewModel === undefined) throw new Error('No menu was loaded');
    return this.viewModel;
  }
}
