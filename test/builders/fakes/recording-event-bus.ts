import type { IEventBus } from '@application/ports/event-bus';
import type { DomainEvent } from '@domain/engine/events/domain-event';

/** Fake: an event bus that keeps every event published, in order. */
export class RecordingEventBus implements IEventBus {
  private readonly published: DomainEvent[] = [];

  publish(event: DomainEvent): void {
    this.published.push(event);
  }

  events(): readonly DomainEvent[] {
    return [...this.published];
  }
}
