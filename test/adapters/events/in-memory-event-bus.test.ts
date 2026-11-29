import { InMemoryEventBus } from '@adapters/events/in-memory-event-bus';
import type { ILogger } from '@application/ports/logger';
import type { DomainEvent } from '@domain/engine/events/domain-event';

function busWithLogger() {
  const errors: string[] = [];
  const logger: ILogger = {
    info: () => undefined,
    warn: () => undefined,
    error: (message) => {
      errors.push(message);
    },
  };
  return { bus: new InMemoryEventBus(logger), errors };
}

describe('InMemoryEventBus', () => {
  it('should_notify_the_subscribers_of_the_published_type_only', () => {
    // Arrange
    const { bus } = busWithLogger();
    const received: DomainEvent[] = [];
    bus.subscribe('SessionStarted', (event) => received.push(event));

    // Act
    bus.publish({ type: 'GameFinished' });
    bus.publish({ type: 'SessionStarted' });

    // Assert
    expect(received).toEqual([{ type: 'SessionStarted' }]);
  });

  it('should_keep_notifying_the_other_subscribers_when_one_throws', () => {
    // Arrange
    const { bus, errors } = busWithLogger();
    const received: string[] = [];
    bus.subscribe('SessionStarted', () => {
      throw new Error('listener bug');
    });
    bus.subscribe('SessionStarted', (event) => received.push(event.type));

    // Act
    bus.publish({ type: 'SessionStarted' });

    // Assert
    expect(received).toEqual(['SessionStarted']);
    expect(errors).toEqual(['Event listener failed']);
  });
});
