import type { IAudioSettingsStore } from '@application/ports/audio-settings-store';
import type { ILanguageSettingStore } from '@application/ports/language-setting-store';
import {
  type AudioSettings,
  DEFAULT_AUDIO_SETTINGS,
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

const UPSERT_SETTING_SQL = `INSERT INTO settings (key, value) VALUES (?, ?)
  ON CONFLICT (key) DO UPDATE SET value = excluded.value`;

function parseBooleanSetting(raw: string, key: string): boolean {
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  throw new Error(`Corrupt local data in setting "${key}"`);
}

async function readSetting(
  db: ISqlDatabase,
  key: string,
): Promise<string | null> {
  const [row] = await db.all('SELECT value FROM settings WHERE key = ?', [key]);
  return row === undefined ? null : textColumn(row, 'value');
}

/**
 * Adapter: the device settings on the local SQLite database (D-06), one row
 * per setting, so they survive closing the app and are never synced (RN-41).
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

  async loadAudioSettings(): Promise<AudioSettings | null> {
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
    const rawVolume = byKey.get(MUSIC_VOLUME_KEY);
    const volume =
      rawVolume === undefined || rawVolume.trim() === ''
        ? NaN
        : Number(rawVolume);
    const effects = Number(byKey.get(EFFECTS_VOLUME_KEY) || NaN);
    return {
      ...(Number.isInteger(effects) && effects >= 0 && effects <= 100
        ? { effectsVolume: effects }
        : {}),
      ...(Number.isInteger(volume) && volume >= 0 && volume <= 100
        ? { musicVolume: volume }
        : {}),
      soundEffectsEnabled:
        rawSoundEffects === undefined
          ? DEFAULT_AUDIO_SETTINGS.soundEffectsEnabled
          : parseBooleanSetting(rawSoundEffects, SOUND_EFFECTS_KEY),
      musicEnabled:
        rawMusic === undefined
          ? DEFAULT_AUDIO_SETTINGS.musicEnabled
          : parseBooleanSetting(rawMusic, MUSIC_KEY),
    };
  }

  async saveAudioSettings(settings: AudioSettings): Promise<void> {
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
      if (settings.effectsVolume !== undefined) {
        await tx.run(UPSERT_SETTING_SQL, [
          EFFECTS_VOLUME_KEY,
          String(settings.effectsVolume),
        ]);
      }
      if (settings.musicVolume !== undefined) {
        await tx.run(UPSERT_SETTING_SQL, [
          MUSIC_VOLUME_KEY,
          String(settings.musicVolume),
        ]);
      }
    });
  }
}

/**
 * Adapter (ISP): `IAudioSettingsStore` backed by the shared `settings` table
 * in `SqliteSettingsStore`.
 */
export class SqliteAudioSettingsStore implements IAudioSettingsStore {
  private readonly settings: SqliteSettingsStore;

  constructor(schema: SqliteSchema) {
    this.settings = new SqliteSettingsStore(schema);
  }

  load(): Promise<AudioSettings | null> {
    return this.settings.loadAudioSettings();
  }

  save(audioSettings: AudioSettings): Promise<void> {
    return this.settings.saveAudioSettings(audioSettings);
  }
}
