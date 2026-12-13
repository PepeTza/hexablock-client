export type HttpRequestFunction = (
  url: string,
  init?: RequestInit,
) => Promise<Response>;

export type HttpMethod = 'GET' | 'POST' | 'PUT';

export interface HttpRequest {
  readonly method: HttpMethod;
  /** Path relative to the API base URL, starting with `/`. */
  readonly path: string;
  readonly accessToken?: string;
  readonly body?: unknown;
}

export type HttpResponse =
  | {
      readonly kind: 'response';
      readonly ok: boolean;
      readonly status: number;
      readonly body: unknown;
    }
  | { readonly kind: 'unreachable' };

/**
 * Facade: shared HTTP client for the API adapters (`api-contracts.md`).
 * Owns base URL normalization, JSON/Bearer headers, the request deadline
 * (`AbortController`), safe JSON decoding on `ok` responses, and mapping
 * network or timeout failures to `unreachable` so each adapter keeps only its
 * own contract.
 */
export class HttpClient {
  private readonly baseUrl: string;

  constructor(
    baseUrl: string,
    private readonly timeoutMs: number,
    private readonly request: HttpRequestFunction = (url, init) =>
      fetch(url, init),
  ) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
  }

  async send(options: HttpRequest): Promise<HttpResponse> {
    const controller = new AbortController();
    let deadline: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeout = new Promise<HttpResponse>((resolve) => {
        deadline = setTimeout(() => {
          controller.abort();
          resolve({ kind: 'unreachable' });
        }, this.timeoutMs);
      });
      return await Promise.race([
        this.perform(options, controller.signal),
        timeout,
      ]);
    } catch {
      return { kind: 'unreachable' };
    } finally {
      clearTimeout(deadline);
    }
  }

  private async perform(
    options: HttpRequest,
    signal: AbortSignal,
  ): Promise<HttpResponse> {
    const headers: Record<string, string> = {};
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (options.accessToken !== undefined) {
      headers.Authorization = 'Bearer ' + options.accessToken;
    }
    const response = await this.request(this.baseUrl + options.path, {
      method: options.method,
      ...(Object.keys(headers).length > 0 ? { headers } : {}),
      ...(options.body !== undefined
        ? { body: JSON.stringify(options.body) }
        : {}),
      signal,
    });
    const body: unknown = response.ok
      ? await response.json().catch(() => null)
      : null;
    return {
      kind: 'response',
      ok: response.ok,
      status: response.status,
      body,
    };
  }
}
