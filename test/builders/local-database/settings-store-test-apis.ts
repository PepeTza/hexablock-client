import type { SqliteSchema } from '@adapters/persistence/sqlite-schema';
import {
  SqliteAudioSettingsStore,
  SqliteHapticsSettingStore,
  SqliteSettingsStore,
} from '@adapters/persistence/sqlite-settings-store';
import {
  type AudioSettings,
  DEFAULT_AUDIO_SETTINGS,
} from '@domain/settings/audio-settings';
import type { Language } from '@domain/settings/language';

import type { NodeSqliteDatabase } from '../fakes/node-sqlite-database';
import { LocalDatabaseTestAPI } from './local-database-test-api';

/**
 * Testing API: the language the player chose, on the local SQLite database
 * (CU-09, RN-41). `given` records each language chosen, in order; `when`
 * saves them, loads the language with a `SqliteSettingsStore`; `then`
 * checks it.
 */
export class LanguageSettingStoreTestAPI extends LocalDatabaseTestAPI<SqliteSettingsStore> {
  private readonly chosen: Language[] = [];
  private loaded: string | null | undefined;

  givenThePlayerChose(language: Language): this {
    this.chosen.push(language);
    return this;
  }

  whenTheLanguageIsLoaded(): Promise<this> {
    return this.run(async (store) => {
      this.loaded = await store.load();
    });
  }

  thenTheLanguageIs(language: Language): this {
    this.ensureRan();
    expect(this.loaded).toBe(language);
    return this;
  }

  thenNoLanguageIsStored(): this {
    this.ensureRan();
    expect(this.loaded).toBeNull();
    return this;
  }

  protected storeOn(schema: SqliteSchema): SqliteSettingsStore {
    return new SqliteSettingsStore(schema);
  }

  protected async holding(store: SqliteSettingsStore): Promise<void> {
    for (const language of this.chosen) await store.save(language);
  }
}

/**
 * Testing API: the audio settings on the local SQLite database (CU-09 A1,
 * HU05, RN-41). Each `given` is one change the player saved, starting from
 * the default settings, or a corrupt row; `when` saves them in order and
 * loads the settings with a `SqliteAudioSettingsStore`; `then` checks them
 * against the last settings saved.
 */
export class AudioSettingsStoreTestAPI extends LocalDatabaseTestAPI<SqliteAudioSettingsStore> {
  private readonly saves: AudioSettings[] = [];
  private rawRows: readonly (readonly [string, string])[] = [];
  private loaded: AudioSettings | null | undefined;

  givenThePlayerSetTheMusicVolumeTo(volume: number): this {
    return this.saving({ musicVolume: volume });
  }

  givenThePlayerSetTheEffectsVolumeTo(volume: number): this {
    return this.saving({ effectsVolume: volume });
  }

  givenThePlayerTurnedOffTheSoundEffects(): this {
    return this.saving({ soundEffectsEnabled: false });
  }

  givenThePlayerTurnedOffTheMusic(): this {
    return this.saving({ musicEnabled: false });
  }

  givenOnlyTogglesAreStored(): this {
    this.rawRows = [
      ['sound_effects', 'false'],
      ['music', 'true'],
    ];
    return this;
  }

  /** The sound effects row holds "maybe" instead of true or false. */
  givenAStoredAudioSettingIsCorrupt(): this {
    this.rawRows = [['sound_effects', 'maybe']];
    return this;
  }

  givenACorruptVolumeSetting(key: string, value: string): this {
    this.rawRows = [
      ['sound_effects', 'true'],
      ['music', 'true'],
      [key, value],
    ];
    return this;
  }

  whenTheAudioSettingsAreLoaded(): Promise<this> {
    return this.run(async (store) => {
      this.loaded = await store.load();
    });
  }

  thenTheLastSavedSettingsAreLoaded(): this {
    this.ensureRan();
    expect(this.loaded).toEqual(this.saves.at(-1));
    return this;
  }

  thenDefaultVolumesAreFilled(): this {
    this.ensureRan();
    expect(this.loaded).toEqual({
      ...DEFAULT_AUDIO_SETTINGS,
      soundEffectsEnabled: false,
      musicEnabled: true,
    });
    return this;
  }

  thenNoAudioSettingsAreStored(): this {
    this.ensureRan();
    expect(this.loaded).toBeNull();
    return this;
  }

  protected storeOn(schema: SqliteSchema): SqliteAudioSettingsStore {
    return new SqliteAudioSettingsStore(schema);
  }

  protected async holding(
    store: SqliteAudioSettingsStore,
    db: NodeSqliteDatabase,
  ): Promise<void> {
    for (const settings of this.saves) await store.save(settings);
    for (const [key, value] of this.rawRows) {
      await db.run('INSERT INTO settings (key, value) VALUES (?, ?)', [
        key,
        value,
      ]);
    }
  }

  /** The settings saved last, with one more change. */
  private saving(change: Partial<AudioSettings>): this {
    this.saves.push({
      ...(this.saves.at(-1) ?? DEFAULT_AUDIO_SETTINGS),
      ...change,
    });
    return this;
  }
}

export class HapticsSettingStoreTestAPI extends LocalDatabaseTestAPI<SqliteHapticsSettingStore> {
  private readonly saves: boolean[] = [];
  private loaded: boolean | null = null;
  private corruptRaw: string | null = null;

  givenThePlayerSavedPlacementHaptics(enabled: boolean): this {
    this.saves.push(enabled);
    return this;
  }

  givenAStoredHapticsSettingIsCorrupt(): this {
    this.corruptRaw = 'maybe';
    return this;
  }

  whenTheHapticsSettingIsLoaded(): Promise<this> {
    return this.run(async (store) => {
      this.loaded = await store.load();
    });
  }

  thenNoHapticsSettingIsStored(): this {
    this.ensureRan();
    expect(this.loaded).toBeNull();
    return this;
  }

  thenTheLoadedHapticsSettingIs(expected: boolean): this {
    this.ensureRan();
    expect(this.loaded).toBe(expected);
    return this;
  }

  protected storeOn(schema: SqliteSchema): SqliteHapticsSettingStore {
    return new SqliteHapticsSettingStore(schema);
  }

  protected async holding(
    store: SqliteHapticsSettingStore,
    db: NodeSqliteDatabase,
  ): Promise<void> {
    for (const enabled of this.saves) await store.save(enabled);
    if (this.corruptRaw !== null) {
      await db.run('INSERT INTO settings (key, value) VALUES (?, ?)', [
        'placement_haptics',
        this.corruptRaw,
      ]);
    }
  }
}
