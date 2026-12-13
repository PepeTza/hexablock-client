import {
  HttpClient,
  type HttpMethod,
  type HttpResponse,
} from '@adapters/http/http-client';

import { AuthSessionMother } from '../auth-session/auth-session-mother';
import {
  BASE_URL,
  type ContractAnswer,
  HttpAdapterTestAPI,
  TEST_TIMEOUT_MS,
} from './http-adapter-test-api';

/**
 * Testing API: shared `HttpClient` plumbing (base URL normalization, headers,
 * deadline cancellation, safe JSON decoding, and unreachable mapping).
 */
export class HttpClientTestAPI extends HttpAdapterTestAPI<HttpResponse> {
  private baseUrl = BASE_URL;
  private method: HttpMethod = 'GET';
  private withToken = false;
  private payload: unknown;

  constructor() {
    super({ kind: 'status', status: 200 });
  }

  givenBaseUrlWithoutTrailingSlash(): this {
    this.baseUrl = BASE_URL.replace(/\/$/, '');
    return this;
  }

  givenABearerToken(): this {
    this.withToken = true;
    return this;
  }

  givenAJsonBody(body: unknown): this {
    this.method = 'POST';
    this.payload = body;
    return this;
  }

  whenSendingTo(path: string): Promise<this> {
    return this.call((request) =>
      new HttpClient(this.baseUrl, TEST_TIMEOUT_MS, request).send({
        method: this.method,
        path,
        ...(this.withToken
          ? { accessToken: AuthSessionMother.aPlayer().accessToken }
          : {}),
        ...(this.payload === undefined ? {} : { body: this.payload }),
      }),
    );
  }

  whenSendingToInvalidJsonResponse(path: string): Promise<this> {
    return this.call(() =>
      new HttpClient(this.baseUrl, TEST_TIMEOUT_MS, () =>
        Promise.resolve(
          new Response('{not-json', {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        ),
      ).send({ method: 'GET', path }),
    );
  }

  thenItIsUnreachable(): this {
    expect(this.theResult()).toEqual({ kind: 'unreachable' });
    return this;
  }

  thenTheResponseBodyIsNull(): this {
    expect(this.theResult()).toEqual({
      kind: 'response',
      ok: true,
      status: 200,
      body: null,
    });
    return this;
  }

  protected contractOf(answer: never): ContractAnswer {
    return answer;
  }
}
