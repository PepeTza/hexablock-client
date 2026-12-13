import { AppTestAPI } from './app-test-api';

/**
 * Testing API: the app on a phone with no API URL configured, so it has no
 * server to talk to (CU-15 A1). `when` wires the app with none of the
 * server fakes the other Testing APIs give it and opens it; `then` reads
 * what the content refresh logged.
 */
export class AppOfflineTestAPI extends AppTestAPI {
  /** The app opens and refreshes its content with no server behind it. */
  async whenTheAppOpensWithoutAServer(): Promise<this> {
    this.wireWithoutServers();
    await this.openingTheAppWithoutARefreshEvent();
    return this;
  }

  /** The refresh stored and replaced nothing, and counted what it could not download. */
  thenTheRefreshBroughtNothingAndCountedTheUnreachableDownloads(): this {
    const refresh = this.logger
      .entries()
      .find(({ message }) => message === 'RefreshContent executed');
    const report = refresh?.context?.output;
    expect(report).toMatchObject({
      levelsStored: 0,
      seedConfigsReplaced: 0,
      boardConfigsReplaced: 0,
    });
    expect(report).not.toMatchObject({ unreachable: 0 });
    return this;
  }
}
