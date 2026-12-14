import type { GameResultViewModel } from '@adapters/presentation/game-result/game-result-view-model';
import { GameResultPresenter } from '@adapters/presentation/game-result/game-result-presenter';
import { LanguageTexts } from '@adapters/presentation/i18n/text-source';

import {
  type GameResultOverrides,
  GameResultMother,
} from './game-result-mother';

type ResultKind = 'aVictory' | 'aDefeat';

/**
 * Testing API: the game result screen's presenter (RF-16, CU-07). `given`
 * records the result; `when` builds it with the Mother and presents it in
 * English; `then` checks one label of the view model each.
 */
export class GameResultTestAPI {
  private kind: ResultKind = 'aVictory';
  private data: GameResultOverrides = {};
  private viewModel: GameResultViewModel | undefined;

  givenTheGameWasWon(): this {
    this.kind = 'aVictory';
    return this;
  }

  givenTheGameWasLost(): this {
    this.kind = 'aDefeat';
    return this;
  }

  givenTheVariantName(variantName: string): this {
    return this.with({ variantName });
  }

  givenAScoreOf(score: number): this {
    return this.with({ score });
  }

  givenANewRecord(): this {
    return this.with({ isNewRecord: true });
  }

  givenStars(stars: number): this {
    return this.with({ stars });
  }

  givenTheSeed(seed: number): this {
    return this.with({ seed });
  }

  givenTheUnlockedLevel(levelId: string): this {
    return this.with({ unlockedLevelId: levelId, nextLevelId: levelId });
  }

  givenTheNextLevel(levelId: string | null): this {
    return this.with({ nextLevelId: levelId });
  }

  givenTheLevel(gameId: GameResultOverrides['gameId'], levelId: string): this {
    return this.with({ gameId, levelId });
  }

  givenSavingFailed(): this {
    return this.with({ saveFailed: true });
  }

  whenTheResultIsPresented(): this {
    const presenter = new GameResultPresenter(new LanguageTexts('en'));
    this.viewModel = presenter.present(GameResultMother[this.kind](this.data));
    return this;
  }

  thenItIsAVictoryTitled(title: string): this {
    expect(this.view().outcome).toBe('victory');
    expect(this.view().title).toBe(title);
    return this;
  }

  thenItIsADefeatTitled(title: string): this {
    expect(this.view().outcome).toBe('defeat');
    expect(this.view().title).toBe(title);
    return this;
  }

  thenTheVariantNameIs(variantName: string): this {
    expect(this.view().variantName).toBe(variantName);
    return this;
  }

  thenTheScoreReads(label: string): this {
    expect(this.view().scoreLabel).toBe(label);
    return this;
  }

  thenTheRecordReads(label: string): this {
    expect(this.view().newRecordLabel).toBe(label);
    return this;
  }

  thenNoRecordIsAnnounced(): this {
    expect(this.view().newRecordLabel).toBeNull();
    return this;
  }

  thenTheStarsRead(label: string): this {
    expect(this.view().starsLabel).toBe(label);
    return this;
  }

  thenNoStarsAreShown(): this {
    expect(this.view().starsLabel).toBeNull();
    return this;
  }

  thenTheSeedReads(label: string): this {
    expect(this.view().seedLabel).toBe(label);
    return this;
  }

  thenNoSeedIsShown(): this {
    expect(this.view().seedLabel).toBeNull();
    return this;
  }

  thenTheNextLevelIs(levelId: string): this {
    expect(this.view().nextLevelId).toBe(levelId);
    return this;
  }

  thenNoNextLevelIsOffered(): this {
    expect(this.view().nextLevelId).toBeNull();
    return this;
  }

  thenTheWarningReads(label: string): this {
    expect(this.view().warningLabel).toBe(label);
    return this;
  }

  thenNoWarningIsShown(): this {
    expect(this.view().warningLabel).toBeNull();
    return this;
  }

  private with(overrides: GameResultOverrides): this {
    this.data = { ...this.data, ...overrides };
    return this;
  }

  private view(): GameResultViewModel {
    if (this.viewModel === undefined) {
      throw new Error('Call whenTheResultIsPresented() before a then.');
    }
    return this.viewModel;
  }
}
