import { EventBusTestAPI } from '@test/builders/event-bus/event-bus-test-api';

describe('InMemoryEventBus', () => {
  let api: EventBusTestAPI;

  beforeEach(() => {
    api = new EventBusTestAPI();
  });

  it('should_notify_the_subscribers_of_the_published_type_only', () => {
    // Given
    api
      .givenASubscriberTo('SessionStarted', 'first')
      .givenASubscriberTo('SessionStarted', 'second');

    // When
    api.whenThesePublish('GameFinished', 'SessionStarted');

    // Then
    api.thenTheyHeard(
      { name: 'first', type: 'SessionStarted' },
      { name: 'second', type: 'SessionStarted' },
    );
  });

  it('should_keep_notifying_the_other_subscribers_when_one_throws', () => {
    // Given
    api
      .givenAFailingSubscriberTo('SessionStarted')
      .givenASubscriberTo('SessionStarted');

    // When
    api.whenThesePublish('SessionStarted');

    // Then
    api
      .thenTheyHeard({ name: 'listener', type: 'SessionStarted' })
      .thenTheFailureIsLogged();
  });

  it('should_stop_notifying_a_subscriber_when_it_unsubscribed', () => {
    // Given
    api
      .givenASubscriberThatLeftTo('SessionStarted')
      .givenASubscriberTo('SessionStarted');

    // When
    api.whenThesePublish('SessionStarted');

    // Then
    api.thenTheyHeard({ name: 'listener', type: 'SessionStarted' });
  });
});
