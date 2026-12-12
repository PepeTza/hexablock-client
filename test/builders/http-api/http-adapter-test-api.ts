import { AuthSessionMother } from '../auth-session/auth-session-mother';
import {
  type ReceivedRequest,
  RecordingHttpServer,
} from '../fakes/recording-http-server';

/** Where the tests' API lives; every path is checked against it. */
export const BASE_URL = 'https://api.test/api/v1/';

/** Longer than any adapter's own timeout, so a silent server always times out. */
const LONGER_THAN_EVERY_TIMEOUT_MS = 60_000;

/**
 * Shared part of the HTTP adapter Testing APIs. `given` tells the
 * `RecordingHttpServer` fake how to answer; each subclass's `when` calls its
 * adapter with the fake instead of `fetch`; `then` checks the adapter's
 * result and the request the server received, which is the API contract.
 * When the server never answers, `when` runs on Jest's fake timers and lets
 * the adapter's own timeout pass.
 */
export abstract class HttpAdapterTestAPI<TResult> {
  protected readonly server = new RecordingHttpServer();
  /** A `given` already fixed the status, the network or the silence. */
  protected scripted = false;
  private outcome: { readonly value: TResult } | undefined;

  givenTheServerAnswers(status: number): this {
    this.server.answering(status);
    this.scripted = true;
    return this;
  }

  givenTheNetworkFails(): this {
    this.server.failingTheNetwork();
    this.scripted = true;
    return this;
  }

  givenTheServerNeverAnswers(): this {
    this.server.neverAnswering();
    this.scripted = true;
    return this;
  }

  /** The adapter sent one request: `method` to the API's `path`. */
  thenTheRequestWas(method: string, path: string): this {
    const request = this.theOnlyRequest();
    expect({ method: request.method, url: request.url }).toEqual({
      method,
      url: BASE_URL + path,
    });
    return this;
  }

  /** The request carried the player's token as a bearer token. */
  thenTheTokenWasSent(): this {
    expect(this.theOnlyRequest().authorization).toBe(
      'Bearer ' + AuthSessionMother.aPlayer().accessToken,
    );
    return this;
  }

  thenTheBodySentWas(body: unknown): this {
    expect(this.theOnlyRequest().body).toEqual(body);
    return this;
  }

  /** The adapter gave up on the request when its time ran out. */
  thenTheRequestWasCancelled(): this {
    expect(this.theOnlyRequest().cancelled).toBe(true);
    return this;
  }

  protected async call(action: () => Promise<TResult>): Promise<this> {
    if (!this.server.waitsForever()) {
      this.outcome = { value: await action() };
      return this;
    }
    jest.useFakeTimers();
    try {
      const pending = action();
      await jest.advanceTimersByTimeAsync(LONGER_THAN_EVERY_TIMEOUT_MS);
      this.outcome = { value: await pending };
    } finally {
      jest.useRealTimers();
    }
    return this;
  }

  protected theResult(): TResult {
    if (this.outcome === undefined) {
      throw new Error(`${this.constructor.name}: call a when…() method first`);
    }
    return this.outcome.value;
  }

  private theOnlyRequest(): ReceivedRequest {
    this.theResult();
    const requests = this.server.requests();
    expect(requests).toHaveLength(1);
    const [request] = requests;
    if (request === undefined) {
      throw new Error(
        `${this.constructor.name}: no request reached the server`,
      );
    }
    return request;
  }
}
