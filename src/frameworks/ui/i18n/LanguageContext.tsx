import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';

import type { Messages } from '@adapters/presentation/i18n/messages';
import type { Language } from '@domain/settings/language';

import { useServices } from '../services/ServicesContext';

interface LanguageState {
  readonly language: Language;
  readonly messages: Messages;
}

const LanguageContext = createContext<LanguageState | null>(null);

/**
 * Observer in the UI: subscribes to the app's texts and redraws every screen
 * below it when the language changes, without restarting (HU06).
 */
export function LanguageProvider({
  children,
}: {
  readonly children: ReactNode;
}) {
  const { texts } = useServices();
  const [state, setState] = useState<LanguageState>(() => ({
    language: texts.language,
    messages: texts.messages(),
  }));

  useEffect(
    () =>
      texts.subscribe((language) =>
        setState({ language, messages: texts.messages() }),
      ),
    [texts],
  );

  return (
    <LanguageContext.Provider value={state}>
      {children}
    </LanguageContext.Provider>
  );
}

function useLanguageState(): LanguageState {
  const state = useContext(LanguageContext);
  if (state === null)
    throw new Error('useMessages must be used inside LanguageProvider');
  return state;
}

/** The texts of the current language, for the screen's own labels. */
export function useMessages(): Messages {
  return useLanguageState().messages;
}

/**
 * The current language, for screens whose texts come from a presenter: put
 * it in the dependencies of the effect that loads the view model, so it is
 * built again in the new language.
 */
export function useLanguage(): Language {
  return useLanguageState().language;
}

/** Picks one text from the catalog, whatever the language. */
export type MessageSelector = (messages: Messages) => string;

/**
 * State for a screen's status line that follows the language: it keeps which
 * text to show, not the text itself, so a language change redraws it in the
 * new language even if nothing else happens (HU06).
 */
export function useLocalizedText(
  initial: MessageSelector,
): readonly [string, (next: MessageSelector) => void] {
  const messages = useMessages();
  // Wrapped in an object: React would call a bare function as an updater.
  const [current, setCurrent] = useState<{ readonly select: MessageSelector }>(
    () => ({ select: initial }),
  );
  const show = useCallback(
    (next: MessageSelector) => setCurrent({ select: next }),
    [],
  );
  return [current.select(messages), show];
}
