import type { Language } from '@domain/settings/language';

/** UI-only chrome labels keyed by language, outside domain/adapter messages. */
export interface ArcillaChromeCopy {
  readonly back: string;
  readonly score: string;
  readonly moves: string;
  readonly time: string;
  readonly left: string;
  readonly goal: string;
  readonly level: string;
  readonly play: string;
  readonly seeLevels: string;
  readonly viewPodium: string;
  readonly yourRank: string;
  readonly completed: string;
  readonly current: string;
  readonly locked: string;
  readonly hubSubtitle: string;
  readonly podium: string;
  readonly swipeHint: string;
  readonly variantTagline: (gameId: string) => string;
}

const ES_TAGLINES: Readonly<Record<string, string>> = {
  'hexa-lines': 'Completa una línea',
  'hexa-fit': 'Encaja cada pieza',
  'hexa-sort': 'Junta pilas del mismo color',
  'hexa-merge': 'Combina números iguales',
};

const EN_TAGLINES: Readonly<Record<string, string>> = {
  'hexa-lines': 'Complete a line',
  'hexa-fit': 'Fit every piece',
  'hexa-sort': 'Stack matching colors',
  'hexa-merge': 'Merge matching numbers',
};

const ES_COPY: ArcillaChromeCopy = {
  back: 'Volver',
  score: 'Puntos',
  moves: 'Jugadas',
  time: 'Tiempo',
  left: 'Faltan',
  goal: 'Meta',
  level: 'Nivel',
  play: 'Jugar',
  seeLevels: 'Ver niveles',
  viewPodium: 'Ver el podio',
  yourRank: 'Tu puesto',
  completed: 'Completado',
  current: 'Actual',
  locked: 'Bloqueado',
  hubSubtitle: 'Elige tu desafío hexagonal',
  podium: 'Podio',
  swipeHint: 'Desliza en 6 direcciones para fusionar',
  variantTagline: (gameId) =>
    ES_TAGLINES[gameId] ?? 'Elige tu desafío hexagonal',
};

const EN_COPY: ArcillaChromeCopy = {
  back: 'Back',
  score: 'Score',
  moves: 'Moves',
  time: 'Time',
  left: 'Left',
  goal: 'Goal',
  level: 'Level',
  play: 'Play',
  seeLevels: 'See levels',
  viewPodium: 'View the podium',
  yourRank: 'Your rank',
  completed: 'Completed',
  current: 'Current',
  locked: 'Locked',
  hubSubtitle: 'Choose your hexagonal challenge',
  podium: 'Podium',
  swipeHint: 'Swipe in 6 directions to merge',
  variantTagline: (gameId) =>
    EN_TAGLINES[gameId] ?? 'Choose your hexagonal challenge',
};

/** Short chrome labels for Arcilla HUD pills, headers, and map legends. */
export function arcillaCopy(language: Language): ArcillaChromeCopy {
  return language === 'es' ? ES_COPY : EN_COPY;
}
