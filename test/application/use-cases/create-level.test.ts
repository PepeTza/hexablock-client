import { CreateLevelTestAPI } from '@test/builders/level-publishing/create-level-test-api';

describe('CreateLevelUseCase', () => {
  let api: CreateLevelTestAPI;

  beforeEach(() => {
    api = new CreateLevelTestAPI();
  });

  it('should_publish_the_level_when_the_validator_accepts_it', async () => {
    // Given (CU-17, D-16)
    api.givenAValidLevel();

    // When
    await api.whenTheAdminPublishes();

    // Then
    api.thenTheServerReceivedTheLevel().thenTheCreatedLevelIsReturned();
  });

  it('should_refuse_the_level_without_sending_it_when_the_validator_rejects_it', async () => {
    // Given
    api.givenTheLevelHasNoGoals();

    // When
    await api.whenTheAdminPublishes();

    // Then
    api.thenNothingIsSent().thenItIsRefusedWith('spec.goals: Expected 1 to 99');
  });

  it('should_refuse_the_level_as_invalid_when_the_validator_gives_no_reason', async () => {
    // Given
    api.givenTheLevelHasNoGoals().givenTheValidatorGivesNoReason();

    // When
    await api.whenTheAdminPublishes();

    // Then
    api.thenNothingIsSent().thenItIsRefusedWith('Invalid level');
  });

  it('should_refuse_the_level_when_its_game_has_no_validator', async () => {
    // Given
    api.givenALevelOf('hexa-fit');

    // When
    await api.whenTheAdminPublishes();

    // Then
    api
      .thenNothingIsSent()
      .thenItIsRefusedWith('hexa-fit levels cannot be validated yet');
  });

  it('should_return_the_server_message_when_the_server_rejects_the_level', async () => {
    // Given
    api.givenTheServerRejectsItWith(
      'spec.colors: must be an integer from 2 to 8',
    );

    // When
    await api.whenTheAdminPublishes();

    // Then
    api.thenItIsRefusedWith('spec.colors: must be an integer from 2 to 8');
  });
});
