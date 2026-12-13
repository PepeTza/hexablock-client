import type { MainMenuPresenter } from '@adapters/presentation/main-menu/main-menu-presenter';
import { ENGLISH } from '@adapters/presentation/i18n/messages-en';
import { SPANISH } from '@adapters/presentation/i18n/messages-es';
import type { Language } from '@domain/settings/language';

import { FixedDeviceLanguage } from '../language/language-fakes';
import { AppTestAPI } from './app-test-api';
import type { WiredApp } from './wired-app-mother';

type MainMenuView = Awaited<ReturnType<MainMenuPresenter['load']>>;

/**
 * Testing API: the language the app starts in and the one the player picks
 * (RN-41, HU06). `given` records the phone's language; `when` loads it, as
 * the app does before its first screen, and changes it from the settings;
 * `then` checks the main menu's text, the language the screens read and
 * whether they were told to redraw.
 */
export class AppLanguageTestAPI extends AppTestAPI {
  private phone = 'en-US';
  private menu: MainMenuView | undefined;
  private readonly redrawn: Language[] = [];

  /** The phone's preferred language, which the player never overrode. */
  givenAPhoneInLanguage(language: string): this {
    this.phone = language;
    return this;
  }

  async whenTheAppLoadsTheLanguage(): Promise<this> {
    await this.startTheApp();
    return this;
  }

  /** The player picks `language` in the settings, once the app has started. */
  async whenThePlayerPicks(language: Language): Promise<this> {
    const { services } = await this.startTheApp();
    services.texts.subscribe((changed) => this.redrawn.push(changed));
    await services.settings.changeLanguage(language);
    this.menu = await services.mainMenu.load();
    return this;
  }

  thenTheMenuIsInSpanish(): this {
    expect(this.theMenu().variants[0]?.progressLabel).toBe(
      SPANISH.mainMenu.bestScore(0),
    );
    return this;
  }

  thenTheMenuIsInEnglish(): this {
    expect(this.theMenu().variants[0]?.progressLabel).toBe(
      ENGLISH.mainMenu.bestScore(0),
    );
    return this;
  }

  /** The screens read `language` and were told to redraw once. */
  thenTheScreensWereToldToRedrawIn(language: Language): this {
    expect(this.theApp().services.texts.language).toBe(language);
    expect(this.redrawn).toEqual([language]);
    return this;
  }

  /** Wires the app on the phone's language and loads it, as the app does before its first screen. */
  private async startTheApp(): Promise<WiredApp> {
    const app = this.wire({
      deviceLanguage: new FixedDeviceLanguage([this.phone]),
    });
    await app.services.loadLanguage();
    this.menu = await app.services.mainMenu.load();
    return app;
  }

  private theMenu(): MainMenuView {
    if (this.menu === undefined) {
      throw new Error(`${this.constructor.name}: call a when…() method first`);
    }
    return this.menu;
  }
}
