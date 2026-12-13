import type { IAudioSettingsStore } from '@application/ports/audio-settings-store';
import type { IHapticsSettingStore } from '@application/ports/haptics-setting-store';
import type { ILanguageSettingStore } from '@application/ports/language-setting-store';
import {
  type AudioSettings,
  DEFAULT_AUDIO_SETTINGS,
  DEFAULT_EFFECTS_VOLUME,
  DEFAULT_MUSIC_VOLUME,
  isVolume,
} from '@domain/settings/audio-settings';
import type { Language } from '@domain/settings/language';

import type { ISqlDatabase } from './sql-database';
import { textColumn } from './sql-row';
import type { SqliteSchema } from './sqlite-schema';

const LANGUAGE_KEY = 'language';
const SOUND_EFFECTS_KEY = 'sound_effects';
const MUSIC_KEY = 'music';
const MUSIC_VOLUME_KEY = 'music_volume';
const EFFECTS_VOLUME_KEY = 'effects_volume';
const PLACEMENT_HAPTICS_KEY = 'placement_haptics';

const DECIMAL_INTEGER = /^\d+$/;

const UPSERT_SETTING_SQL = `INSERT INTO settings (key, value) VALUES (?, ?)
  ON CONFLICT (key) DO UPDATE SET value = excluded.value`;

function parseBooleanSetting(raw: string, key: string): boolean {
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  throw new Error(`Corrupt local data in setting "${key}"`);
}

function parseVolumeSetting(raw: string, key: string): number {
  if (!DECIMAL_INTEGER.test(raw)) {
    throw new Error(`Corrupt local data in setting "${key}"`);
  }
  const parsed = Number(raw);
  if (!isVolume(parsed)) {
    throw new Error(`Corrupt local data in setting "${key}"`);
  }
  return parsed;
}

async function readSetting(
  db: ISqlDatabase,
  key: string,
): Promise<string | null> {
  const [row] = await db.all('SELECT value FROM settings WHERE key = ?', [key]);
  return row === undefined ? null : textColumn(row, 'value');
}

/**
 * Adapter: the device language on the local SQLite database (D-06), stored in
 * the shared `settings` table so it survives closing the app and is never
 * synced (RN-41).
 */
export class SqliteSettingsStore implements ILanguageSettingStore {
  constructor(private readonly schema: SqliteSchema) {}

  async load(): Promise<string | null> {
    const db = await this.schema.open();
    return readSetting(db, LANGUAGE_KEY);
  }

  async save(language: Language): Promise<void> {
    const db = await this.schema.open();
    await db.run(UPSERT_SETTING_SQL, [LANGUAGE_KEY, language]);
  }
}

/**
 * Adapter (ISP): `IAudioSettingsStore` backed by the shared `settings` table
 * (D-06, CU-09, HU05). Older rows without volumes fall back to the domain
 * defaults; corrupt toggles or volumes throw consistently.
 */
export class SqliteAudioSettingsStore implements IAudioSettingsStore {
  constructor(private readonly schema: SqliteSchema) {}

  async load(): Promise<AudioSettings | null> {
    const db = await this.schema.open();
    const rows = await db.all(
      'SELECT key, value FROM settings WHERE key IN (?, ?, ?, ?)',
      [SOUND_EFFECTS_KEY, MUSIC_KEY, MUSIC_VOLUME_KEY, EFFECTS_VOLUME_KEY],
    );
    if (rows.length === 0) return null;
    const byKey = new Map<string, string>();
    for (const row of rows) {
      byKey.set(textColumn(row, 'key'), textColumn(row, 'value'));
    }
    const rawSoundEffects = byKey.get(SOUND_EFFECTS_KEY);
    const rawMusic = byKey.get(MUSIC_KEY);
    const rawEffectsVolume = byKey.get(EFFECTS_VOLUME_KEY);
    const rawMusicVolume = byKey.get(MUSIC_VOLUME_KEY);
    return {
      soundEffectsEnabled:
        rawSoundEffects === undefined
          ? DEFAULT_AUDIO_SETTINGS.soundEffectsEnabled
          : parseBooleanSetting(rawSoundEffects, SOUND_EFFECTS_KEY),
      musicEnabled:
        rawMusic === undefined
          ? DEFAULT_AUDIO_SETTINGS.musicEnabled
          : parseBooleanSetting(rawMusic, MUSIC_KEY),
      effectsVolume:
        rawEffectsVolume === undefined
          ? DEFAULT_EFFECTS_VOLUME
          : parseVolumeSetting(rawEffectsVolume, EFFECTS_VOLUME_KEY),
      musicVolume:
        rawMusicVolume === undefined
          ? DEFAULT_MUSIC_VOLUME
          : parseVolumeSetting(rawMusicVolume, MUSIC_VOLUME_KEY),
    };
  }

  async save(settings: AudioSettings): Promise<void> {
    const db = await this.schema.open();
    await db.transaction(async (tx) => {
      await tx.run(UPSERT_SETTING_SQL, [
        SOUND_EFFECTS_KEY,
        settings.soundEffectsEnabled ? 'true' : 'false',
      ]);
      await tx.run(UPSERT_SETTING_SQL, [
        MUSIC_KEY,
        settings.musicEnabled ? 'true' : 'false',
      ]);
      await tx.run(UPSERT_SETTING_SQL, [
        EFFECTS_VOLUME_KEY,
        String(settings.effectsVolume),
      ]);
      await tx.run(UPSERT_SETTING_SQL, [
        MUSIC_VOLUME_KEY,
        String(settings.musicVolume),
      ]);
    });
  }
}

/**
 * Adapter (ISP): `IHapticsSettingStore` backed by the shared `settings` table
 * (D-06, CU-09, RN-41).
 */
export class SqliteHapticsSettingStore implements IHapticsSettingStore {
  constructor(private readonly schema: SqliteSchema) {}

  async load(): Promise<boolean | null> {
    const db = await this.schema.open();
    const raw = await readSetting(db, PLACEMENT_HAPTICS_KEY);
    return raw === null
      ? null
      : parseBooleanSetting(raw, PLACEMENT_HAPTICS_KEY);
  }

  async save(enabled: boolean): Promise<void> {
    const db = await this.schema.open();
    await db.run(UPSERT_SETTING_SQL, [
      PLACEMENT_HAPTICS_KEY,
      enabled ? 'true' : 'false',
    ]);
  }
}
