import { HttpClient } from '@adapters/http/http-client';

import { AuthSessionMother } from '../auth-session/auth-session-mother';
import {
  type ReceivedRequest,
  RecordingHttpServer,
} from '../fakes/recording-http-server';

/** Where the tests' API lives; every path is checked against it. */
export const BASE_URL = 'https://api.test/api/v1/';

/** Shared test deadline for HTTP adapters. */
export const TEST_TIMEOUT_MS = 10_000;

/** Longer than `TEST_TIMEOUT_MS`, so a silent server always times out. */
const LONGER_THAN_EVERY_TIMEOUT_MS = 60_000;

/** The function an adapter uses instead of `fetch`. */
export type Request = RecordingHttpServer['request'];

export function httpClientFor(request: Request): HttpClient {
  return new HttpClient(BASE_URL, TEST_TIMEOUT_MS, request);
}

/**
 * How the server answers, as `given` records it: a bare status, a failed
 * network, silence, or one of the answers a subclass knows how to write in
 * the contract's shape (`TAnswer`).
 */
export type ServerAnswer<TAnswer> =
  | { readonly kind: 'status'; readonly status: number }
  | { readonly kind: 'network-fails' }
  | { readonly kind: 'never-answers' }
  | { readonly kind: 'sends'; readonly answer: TAnswer };

/** A contract answer: the status and the JSON body the server sends. */
export interface ContractAnswer {
  readonly status: number;
  readonly body: unknown;
}

/**
 * Shared part of the HTTP adapter Testing APIs. `given` only records how the
 * server answers; `when` creates the `RecordingHttpServer` fake, applies
 * that answer (asking the subclass to write its own answers in the
 * contract's shape) and calls the adapter with the fake instead of `fetch`;
 * `then` checks the adapter's result and the request the server received,
 * which is the API contract. When the server never answers, `when` runs on
 * Jest's fake timers and lets the adapter's own timeout pass.
 */
export abstract class HttpAdapterTestAPI<TResult, TAnswer = never> {
  private answer: ServerAnswer<TAnswer>;
  private server: RecordingHttpServer | undefined;
  private outcome: { readonly value: TResult } | undefined;

  protected constructor(firstAnswer: ServerAnswer<TAnswer>) {
    this.answer = firstAnswer;
  }

  givenTheServerAnswers(status: number): this {
    this.answer = { kind: 'status', status };
    return this;
  }

  givenTheNetworkFails(): this {
    this.answer = { kind: 'network-fails' };
    return this;
  }

  givenTheServerNeverAnswers(): this {
    this.answer = { kind: 'never-answers' };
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

  /** Records one of the subclass's own answers. */
  protected givenTheServerSends(answer: TAnswer): this {
    this.answer = { kind: 'sends', answer };
    return this;
  }

  /** The subclass's answer, or `null` when the server answers otherwise. */
  protected theAnswerSent(): TAnswer | null {
    return this.answer.kind === 'sends' ? this.answer.answer : null;
  }

  /** Writes one of the subclass's answers in the contract's shape. */
  protected abstract contractOf(answer: TAnswer): ContractAnswer;

  protected async call(
    action: (request: Request) => Promise<TResult>,
  ): Promise<this> {
    const server = this.theServer();
    if (this.answer.kind !== 'never-answers') {
      this.outcome = { value: await action(server.request) };
      return this;
    }
    jest.useFakeTimers();
    try {
      const pending = action(server.request);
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

  private theServer(): RecordingHttpServer {
    const server = new RecordingHttpServer();
    const answer = this.answer;
    if (answer.kind === 'status') server.answering(answer.status);
    if (answer.kind === 'network-fails') server.failingTheNetwork();
    if (answer.kind === 'never-answers') server.neverAnswering();
    if (answer.kind === 'sends') {
      const { status, body } = this.contractOf(answer.answer);
      server.answering(status, body);
    }
    this.server = server;
    return server;
  }

  private theOnlyRequest(): ReceivedRequest {
    this.theResult();
    const requests = this.server?.requests() ?? [];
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
