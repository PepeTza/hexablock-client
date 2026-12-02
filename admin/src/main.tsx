import {
  LoadSeedConfigsUseCase,
  SaveSeedConfigUseCase,
} from '@application/use-cases/seed-settings';
import { CreateLevelUseCase } from '@application/use-cases/create-level';
import { LoginUseCase } from '@application/use-cases/login';
import { createHexFitLevelValidator } from '@domain/variants/hexa-fit/hex-fit-level-validator';
import { createHexSortLevelValidator } from '@domain/variants/hexa-sort/hex-sort-level-validator';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './App';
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
const login = new LoginUseCase(
  new HttpAuthService(apiUrl),
  ['admin'],
  new MemorySessionStore(),
  // The panel has no subscribers to `SessionStarted`.
  { publish: () => undefined },
);

const fitValidator = createHexFitLevelValidator();
const sortValidator = createHexSortLevelValidator();

createRoot(root).render(
  <StrictMode>
    <App
      login={login}
      seedSettingsFor={({ accessToken }) => {
        const repository = new HttpSeedConfigRepository(apiUrl, accessToken);
        return {
          variants: PANEL_VARIANTS,
          load: new LoadSeedConfigsUseCase(repository, PANEL_VARIANTS),
          save: new SaveSeedConfigUseCase(repository, PANEL_VARIANTS),
        };
      }}
      fitLevelEditorFor={({ accessToken }) => ({
        validator: fitValidator,
        createLevel: new CreateLevelUseCase(
          new Map([['hexa-fit', fitValidator]]),
          new HttpLevelPublisher(apiUrl, accessToken),
        ),
      })}
      sortLevelEditorFor={({ accessToken }) => ({
        // One validator for "Validate" and for the use case, so they agree.
        validator: sortValidator,
        createLevel: new CreateLevelUseCase(
          new Map([['hexa-sort', sortValidator]]),
          new HttpLevelPublisher(apiUrl, accessToken),
        ),
      })}
    />
  </StrictMode>,
);
