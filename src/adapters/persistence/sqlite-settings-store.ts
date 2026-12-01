import type { ILanguageSettingStore } from '@application/ports/language-setting-store';
import type { Language } from '@domain/settings/language';

import { textColumn } from './sql-row';
import type { SqliteSchema } from './sqlite-schema';

const LANGUAGE_KEY = 'language';

/**
 * Adapter: the device settings on the local SQLite database (D-06), one row
 * per setting, so they survive closing the app and are never synced (RN-41).
 * Today only the language (#66); music and effects (HU05) can be more keys
 * of the same table behind their own port.
 */
export class SqliteSettingsStore implements ILanguageSettingStore {
  constructor(private readonly schema: SqliteSchema) {}

  async load(): Promise<string | null> {
    const db = await this.schema.open();
    const [row] = await db.all('SELECT value FROM settings WHERE key = ?', [
      LANGUAGE_KEY,
    ]);
    return row === undefined ? null : textColumn(row, 'value');
  }

  async save(language: Language): Promise<void> {
    const db = await this.schema.open();
    await db.run(
      `INSERT INTO settings (key, value) VALUES (?, ?)
         ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
      [LANGUAGE_KEY, language],
    );
  }
}
