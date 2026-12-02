import { CreateLevelTestBuilder } from '@test/builders/create-level-test-builder';

describe('CreateLevelUseCase', () => {
  it('should_publish_the_level_when_the_validator_accepts_it', async () => {
    // Arrange
    const scenario = new CreateLevelTestBuilder();

    // Act
    await scenario.whenTheAdminPublishes();

    // Assert
    scenario.thenTheServerReceivedTheDraft();
    scenario.thenTheCreatedLevelIsReturned();
  });

  it('should_not_call_the_server_when_the_validator_rejects_the_spec', async () => {
    // Arrange
    const scenario = new CreateLevelTestBuilder().givenAnInvalidSpec();

    // Act
    await scenario.whenTheAdminPublishes();

    // Assert
    scenario.thenNothingWasSent();
    scenario.thenItFailsWith('invalid-level', 'spec.goals: Expected 1 to 99');
  });

  it('should_reject_the_level_when_its_game_has_no_validator', async () => {
    // Arrange
    const scenario = new CreateLevelTestBuilder().givenALevelOf('hexa-fit');

    // Act
    await scenario.whenTheAdminPublishes();

    // Assert
    scenario.thenNothingWasSent();
    scenario.thenItFailsWith(
      'invalid-level',
      'hexa-fit levels cannot be validated yet',
    );
  });

  it('should_return_the_server_message_when_publishing_fails', async () => {
    // Arrange
    const scenario = new CreateLevelTestBuilder().givenTheServerRejectsIt(
      'spec.colors: must be an integer from 2 to 8',
    );

    // Act
    await scenario.whenTheAdminPublishes();

    // Assert
    scenario.thenItFailsWith(
      'invalid-level',
      'spec.colors: must be an integer from 2 to 8',
    );
  });
});
