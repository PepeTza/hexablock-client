import { LoadLevelTestAPI } from '@test/builders/level-selection/load-level-test-api';

describe('LoadLevelUseCase', () => {
  let api: LoadLevelTestAPI;

  beforeEach(() => {
    api = new LoadLevelTestAPI();
  });

  it('should_return_the_whole_level_with_its_spec_when_the_phone_has_it', async () => {
    // Given (CU-01 step 3, RN-38)
    api.givenThePhoneHasTheLevels('fit-01', 'fit-02');

    // When
    await api.whenTheLevelIsLoaded('fit-02');

    // Then
    api.thenTheWholeLevelIsReturned('fit-02');
  });

  it('should_return_nothing_when_the_level_does_not_exist', async () => {
    // Given
    api.givenThePhoneHasTheLevels('fit-01');

    // When
    await api.whenTheLevelIsLoaded('fit-07');

    // Then
    api.thenNoLevelIsReturned();
  });
});
