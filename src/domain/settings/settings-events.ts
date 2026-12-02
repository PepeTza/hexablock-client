import type { DomainEvent } from '../engine/events/domain-event';
import type { AudioSettings } from './audio-settings';
import type { Language } from './language';

/**
 * The player chose another language (CU-09 step 4). The UI subscribes
 * (Observer) and shows every text in it without restarting (HU06).
 */
export interface LanguageChanged extends DomainEvent {
  readonly type: 'LanguageChanged';
  readonly language: Language;
}

/**
 * The player toggled sound effects or music (CU-09 step 4, HU05). Audio and
 * settings presentation react without restarting.
 */
export interface AudioSettingsChanged extends DomainEvent {
  readonly type: 'AudioSettingsChanged';
  readonly settings: AudioSettings;
}
