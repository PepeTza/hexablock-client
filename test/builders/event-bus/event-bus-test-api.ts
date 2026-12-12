import { InMemoryEventBus } from '@adapters/events/in-memory-event-bus';
import type { DomainEvent } from '@domain/engine/events/domain-event';

import { RecordingLogger } from '../fakes/recording-logger';

interface Subscriber {
  readonly name: string;
  readonly type: string;
  readonly throws: boolean;
  readonly unsubscribes: boolean;
}

/**
 * Testing API: the app's event bus (Observer). `given` records the
 * subscribers by name and the event type each listens to; `when` subscribes
 * them to an `InMemoryEventBus` with a recording logger and publishes;
 * `then` checks which subscribers heard which events and what was logged.
 */
export class EventBusTestAPI {
  private readonly subscribers: Subscriber[] = [];
  private readonly logger = new RecordingLogger();
  private readonly heard: { name: string; type: string }[] = [];
  private published = false;

  givenASubscriberTo(type: string, name = 'listener'): this {
    this.subscribers.push({ name, type, throws: false, unsubscribes: false });
    return this;
  }

  givenAFailingSubscriberTo(type: string, name = 'failing'): this {
    this.subscribers.push({ name, type, throws: true, unsubscribes: false });
    return this;
  }

  givenASubscriberThatLeftTo(type: string, name = 'gone'): this {
    this.subscribers.push({ name, type, throws: false, unsubscribes: true });
    return this;
  }

  whenThesePublish(...types: string[]): this {
    const bus = new InMemoryEventBus(this.logger);
    for (const subscriber of this.subscribers) {
      const unsubscribe = bus.subscribe(
        subscriber.type,
        (event: DomainEvent) => {
          if (subscriber.throws) throw new Error('listener bug');
          this.heard.push({ name: subscriber.name, type: event.type });
        },
      );
      if (subscriber.unsubscribes) unsubscribe();
    }
    for (const type of types) bus.publish({ type });
    this.published = true;
    return this;
  }

  /** Every event each subscriber heard, in order. */
  thenTheyHeard(...heard: { name: string; type: string }[]): this {
    this.ensurePublished();
    expect(this.heard).toEqual(heard);
    return this;
  }

  thenTheFailureIsLogged(): this {
    this.ensurePublished();
    expect(
      this.logger.entries().map(({ level, message }) => [level, message]),
    ).toEqual([['error', 'Event listener failed']]);
    return this;
  }

  private ensurePublished(): void {
    if (!this.published) {
      throw new Error('EventBusTestAPI: call whenThesePublish()');
    }
  }
}
