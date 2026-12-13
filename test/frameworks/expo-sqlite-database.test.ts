import { ExpoSqliteDatabaseTestAPI } from '@test/builders/phone-storage/expo-sqlite-database-test-api';

describe('ExpoSqliteDatabase', () => {
  it('should_not_open_the_file_when_the_database_is_created', () => {
    // Given
    const api = new ExpoSqliteDatabaseTestAPI();

    // When
    api.whenTheDatabaseIsCreated();

    // Then
    api.thenTheFileWasNotOpenedYet();
  });

  it('should_open_the_file_once_when_several_statements_run', async () => {
    // Given
    const api = new ExpoSqliteDatabaseTestAPI();

    // When
    await api.whenSeveralStatementsRun();

    // Then
    api.thenTheFileWasOpenedOnce();
  });

  it('should_open_the_file_again_when_the_first_open_failed', async () => {
    // Given
    const api = new ExpoSqliteDatabaseTestAPI().givenTheFirstOpenFails();

    // When
    await api.whenAStatementRunsAfterTheFirstOpenFailed();

    // Then
    api
      .thenTheFirstOpenFailureReachesTheCaller()
      .thenTheFileWasOpenedAgain()
      .thenTheNextStatementRan();
  });

  it('should_run_the_next_statement_when_the_previous_one_failed', async () => {
    // Given
    const api = new ExpoSqliteDatabaseTestAPI()
      .givenAStatementFails()
      .givenTheDatabaseHoldsRows();

    // When
    await api.whenAStatementFailsAndAnotherFollows();

    // Then
    api
      .thenTheStatementFailureReachesTheCaller()
      .thenTheNextStatementRan()
      .thenTheRowsAreReturned();
  });

  it('should_run_a_write_after_the_transaction_when_it_arrives_during_one', async () => {
    // Given
    const api = new ExpoSqliteDatabaseTestAPI();

    // When
    await api.whenAWriteArrivesWhileASaveIsOpen();

    // Then
    api.thenTheWriteRanAfterTheTransaction();
  });

  it('should_return_the_read_result_when_a_write_arrives_during_a_read_transaction', async () => {
    // Given
    const api = new ExpoSqliteDatabaseTestAPI();

    // When
    await api.whenAWriteArrivesWhileAReadIsOpen();

    // Then
    api.thenTheReadKeptItsTurnAndReturnedItsResult();
  });

  it('should_pass_the_error_and_roll_back_when_a_transaction_fails', async () => {
    // Given
    const api = new ExpoSqliteDatabaseTestAPI();

    // When
    await api.whenATransactionFailsAndAStatementFollows();

    // Then
    api.thenTheTransactionFailureReachesTheCaller();
  });

  it('should_join_the_open_transaction_when_a_transaction_starts_inside_one', async () => {
    // Given
    const api = new ExpoSqliteDatabaseTestAPI();

    // When
    await api.whenATransactionOpensAnotherOne();

    // Then
    api.thenTheInnerTransactionJoinedTheOpenOne();
  });

  it('should_pass_the_values_to_the_database_when_a_statement_has_values', async () => {
    // Given
    const api = new ExpoSqliteDatabaseTestAPI();

    // When
    await api.whenAStatementRunsWithValues();

    // Then
    api.thenTheValuesReachedTheDatabase();
  });
});
