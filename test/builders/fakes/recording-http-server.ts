/** One request as the server received it. */
export interface ReceivedRequest {
  readonly url: string;
  readonly method: string;
  readonly authorization: string | null;
  /** The JSON body, already parsed, or `undefined` when there was none. */
  readonly body: unknown;
  /** Whether the client gave up on it (its signal was aborted). */
  readonly cancelled: boolean;
}

type Behaviour =
  | {
      readonly kind: 'answers';
      readonly status: number;
      readonly body: unknown;
    }
  | { readonly kind: 'network-fails' }
  | { readonly kind: 'never-answers' };

/**
 * Fake: the API server seen through `fetch`. It answers every request with
 * what the test gave it, or the network fails, or it never answers and only
 * gives up when the client aborts. It keeps every request it received: what
 * the client sends is the contract these tests protect.
 */
export class RecordingHttpServer {
  private behaviour: Behaviour = {
    kind: 'answers',
    status: 200,
    body: {},
  };
  private readonly received: {
    readonly url: string;
    readonly init: RequestInit | undefined;
  }[] = [];

  answering(status: number, body: unknown = { message: 'server text' }): void {
    this.behaviour = { kind: 'answers', status, body };
  }

  failingTheNetwork(): void {
    this.behaviour = { kind: 'network-fails' };
  }

  neverAnswering(): void {
    this.behaviour = { kind: 'never-answers' };
  }

  waitsForever(): boolean {
    return this.behaviour.kind === 'never-answers';
  }

  /** The function the adapter uses instead of `fetch`. */
  readonly request = (url: string, init?: RequestInit): Promise<Response> => {
    this.received.push({ url, init });
    const behaviour = this.behaviour;
    if (behaviour.kind === 'network-fails')
      return Promise.reject(new TypeError('Network request failed'));
    if (behaviour.kind === 'never-answers')
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () =>
          reject(new Error('aborted')),
        );
      });
    return Promise.resolve(
      new Response(JSON.stringify(behaviour.body), {
        status: behaviour.status,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  };

  requests(): readonly ReceivedRequest[] {
    return this.received.map(({ url, init }) => ({
      url,
      method: init?.method ?? 'GET',
      authorization: new Headers(init?.headers).get('Authorization'),
      body: parsedBody(init?.body),
      cancelled: init?.signal?.aborted ?? false,
    }));
  }
}

function parsedBody(body: RequestInit['body']): unknown {
  if (typeof body !== 'string') return undefined;
  const parsed: unknown = JSON.parse(body);
  return parsed;
}
