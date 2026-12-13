import type { Either } from '@application/common/either';
import type { LevelSelection } from '@application/use-cases/load-levels';

import { InMemoryProgressRepository } from '../fakes/in-memory-progress-repository';
import type { LogEntry } from '../fakes/recording-logger';
import { AppTestAPI } from './app-test-api';
import type { WiredApp } from './wired-app-mother';

const STORAGE_ERROR = new Error('Storage unavailable');

/**
 * Testing API: the app wired by the composition root while its storage
 * fails, to see what the wired load use cases report and log (RNF-04).
 * `given` sets what fails; `when` calls the wired service the screens use;
 * `then` checks the answer and the logger's entries.
 */
export class AppLoadFailureTestAPI extends AppTestAPI {
  private progress: InMemoryProgressRepository | undefined;
  private levelsFail = false;
  private levelsOutcome: Either<Error, LevelSelection> | undefined;
  private menuProgressLabels: (string | null)[] | undefined;

  givenTheProgressCannotBeLoaded(): this {
    this.progress = new InMemoryProgressRepository();
    this.progress.failLoadingWith(STORAGE_ERROR);
    return this;
  }

  givenTheLevelsCannotBeLoaded(): this {
    this.levelsFail = true;
    return this;
  }

  async whenTheLevelSelectionIsLoaded(): Promise<this> {
    const { loadLevels } = this.wireTheApp().services;
    if (loadLevels === undefined) throw new Error('The app has no loadLevels');
    this.levelsOutcome = await loadLevels.execute({ gameId: 'hexa-fit' });
    return this;
  }

  async whenTheMainMenuIsLoaded(): Promise<this> {
    const menu = await this.wireTheApp().services.mainMenu.load();
    this.menuProgressLabels = menu.variants.map(
      ({ progressLabel }) => progressLabel,
    );
    return this;
  }

  thenTheLevelSelectionFailsWithTheStorageError(): this {
    const error = this.levelsOutcome?.fold(
      (failure) => failure,
      () => null,
    );
    expect(error?.cause).toBe(STORAGE_ERROR);
    return this;
  }

  thenTheMenuShowsNoProgress(): this {
    expect(this.menuProgressLabels).toEqual(
      this.menuProgressLabels?.map(() => null),
    );
    expect(this.menuProgressLabels?.length).toBeGreaterThan(0);
    return this;
  }

  thenAnErrorIsLoggedFor(useCase: string): this {
    const logged = this.errors().filter(
      ({ message }) => message === `${useCase} failed`,
    );
    expect(logged).toHaveLength(1);
    expect(logged[0]?.context).toMatchObject({ useCase });
    return this;
  }

  private errors(): readonly LogEntry[] {
    return this.logger.entries().filter(({ level }) => level === 'error');
  }

  private wireTheApp(): WiredApp {
    return this.wire({
      ...(this.progress === undefined ? {} : { progress: this.progress }),
      ...(this.levelsFail
        ? { levels: { findByGame: () => Promise.reject(STORAGE_ERROR) } }
        : {}),
    });
  }
}
