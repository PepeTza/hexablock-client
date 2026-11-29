import type { IEventBus } from '@application/ports/event-bus';
import type { ILogger } from '@application/ports/logger';
import type { DomainEvent } from '@domain/engine/events/domain-event';

type Listener = (event: DomainEvent) => void;

/**
 * Observer: delivers each published event to the listeners subscribed to its
 * `type`, in order. Use cases only see `IEventBus.publish`; subscribing is for
 * the composition root (ISP). A listener that throws is logged and the others
 * still receive the event, as in `GameEngine` (#113).
 */
export class InMemoryEventBus implements IEventBus {
  private readonly listeners = new Map<string, Listener[]>();

  constructor(private readonly logger: ILogger) {}

  /** Subscribes to one event type; returns a function that unsubscribes. */
  subscribe(type: string, listener: Listener): () => void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
    return () => {
      this.listeners.set(
        type,
        (this.listeners.get(type) ?? []).filter((each) => each !== listener),
      );
    };
  }

  publish(event: DomainEvent): void {
    for (const listener of this.listeners.get(event.type) ?? []) {
      try {
        listener(event);
      } catch (error) {
        this.logger.error('Event listener failed', {
          type: event.type,
          error: String(error),
        });
      }
    }
  }
}
