import {
  LoadSeedConfigsUseCase,
  SaveSeedConfigUseCase,
} from '@application/use-cases/seed-settings';
import { AsyncExceptionHandlingCommandServiceDecorator } from '@application/aspects/exception-handling-decorator';
import {
  AsyncLoggingCommandServiceDecorator,
  type CommandLogDescription,
} from '@application/aspects/logging-use-case-decorator';
import type { LevelDraft } from '@application/ports/level-publisher';
import type { IClock, ILogger } from '@application/ports/logger';
import {
  LoadBoardConfigUseCase,
  SaveBoardConfigUseCase,
} from '@application/use-cases/board-settings';
import { CreateLevelUseCase } from '@application/use-cases/create-level';
import { BOARD_CONFIG_GAMES } from '@domain/content/board-config';
import { LoginUseCase } from '@application/use-cases/login';
import type { AsyncCommandService } from '@application/use-cases/use-case';
import type { LevelDefinition } from '@domain/content/level-definition';
import { createHexFitLevelValidator } from '@domain/variants/hexa-fit/hex-fit-level-validator';
import { createHexSortLevelValidator } from '@domain/variants/hexa-sort/hex-sort-level-validator';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './App';
import { HttpBoardConfigRepository } from './http-board-config-repository';
import { HttpSeedConfigRepository } from './http-seed-config-repository';
import { HttpAuthService } from './http-auth-service';
import { HttpLevelPublisher } from './http-level-publisher';
import { MemorySessionStore } from './memory-session-store';
import { PANEL_VARIANTS } from './seed-variants';
import './styles.css';

const root = document.getElementById('root');
if (!root) {
  throw new Error('index.html has no #root element');
}

const apiUrl = String(import.meta.env.VITE_API_URL ?? '/api/v1');
// The same logger and clock the app's composition root uses.
const logger: ILogger = console;
const clock: IClock = { now: Date.now };

/**
 * The aspects every panel use case gets, as in the app (ADR-06, RNF-04):
 * logging outside, exception handling inside, so an unexpected rejection
 * reaches the screen as `Left(UnexpectedError)` and is logged. Only the
 * fields `describe` names are logged (decision 22).
 */
function withAspects<TCommand, TResult>(
  name: string,
  useCase: AsyncCommandService<TCommand, TResult>,
  describe?: CommandLogDescription<TCommand, TResult>,
): AsyncCommandService<TCommand, TResult> {
  return new AsyncLoggingCommandServiceDecorator(
    name,
    new AsyncExceptionHandlingCommandServiceDecorator(useCase),
    logger,
    clock,
    describe,
  );
}

/** Where the login saves the admin session; sign-out clears it. */
const sessions = new MemorySessionStore();
// Nothing logged: the credentials and the session hold secrets.
const login = withAspects(
  'Login',
  new LoginUseCase(
    new HttpAuthService(apiUrl),
    ['admin'],
    sessions,
    // The panel has no subscribers to `SessionStarted`.
    { publish: () => undefined },
  ),
);

/** A publication logs its game, and the id and order the level got. */
const levelLog: CommandLogDescription<LevelDraft, LevelDefinition> = {
  input: ({ gameId }) => ({ gameId }),
  output: ({ id, order }) => ({ id, order }),
};

const fitValidator = createHexFitLevelValidator();
const sortValidator = createHexSortLevelValidator();
// The panel edits the board of the first game whose board size is server
// config; today only Hexa Merge (#348).
const boardGame = PANEL_VARIANTS.find((variant) =>
  BOARD_CONFIG_GAMES.includes(variant.gameId),
);

createRoot(root).render(
  <StrictMode>
    <App
      login={login}
      signOut={() => sessions.clear()}
      seedSettingsFor={({ accessToken }) => {
        const repository = new HttpSeedConfigRepository(apiUrl, accessToken);
        return {
          variants: PANEL_VARIANTS,
          load: withAspects(
            'LoadSeedConfigs',
            new LoadSeedConfigsUseCase(repository, PANEL_VARIANTS),
          ),
          save: withAspects(
            'SaveSeedConfig',
            new SaveSeedConfigUseCase(repository, PANEL_VARIANTS),
            { input: ({ target }) => ({ ...target }) },
          ),
        };
      }}
      boardSettingsFor={
        boardGame &&
        (({ accessToken }) => {
          const repository = new HttpBoardConfigRepository(apiUrl, accessToken);
          return {
            game: boardGame,
            load: withAspects(
              'LoadBoardConfig',
              new LoadBoardConfigUseCase(repository),
            ),
            save: withAspects(
              'SaveBoardConfig',
              new SaveBoardConfigUseCase(repository),
            ),
          };
        })
      }
      fitLevelEditorFor={({ accessToken }) => ({
        validator: fitValidator,
        createLevel: withAspects(
          'CreateLevel',
          new CreateLevelUseCase(
            new Map([['hexa-fit', fitValidator]]),
            new HttpLevelPublisher(apiUrl, accessToken),
          ),
          levelLog,
        ),
      })}
      sortLevelEditorFor={({ accessToken }) => ({
        // One validator for "Validate" and for the use case, so they agree.
        validator: sortValidator,
        createLevel: withAspects(
          'CreateLevel',
          new CreateLevelUseCase(
            new Map([['hexa-sort', sortValidator]]),
            new HttpLevelPublisher(apiUrl, accessToken),
          ),
          levelLog,
        ),
      })}
    />
  </StrictMode>,
);
