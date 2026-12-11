import { SqliteSchema } from '@adapters/persistence/sqlite-schema';
import {
  SqliteAudioSettingsStore,
  SqliteSettingsStore,
} from '@adapters/persistence/sqlite-settings-store';
import {
  anInMemorySchema,
  aTemporaryDatabaseFile,
  NodeSqliteDatabase,
} from '@test/builders/node-sqlite-database';

describe('SqliteSettingsStore', () => {
  it('should_return_null_when_no_language_was_chosen', async () => {
    // Arrange
    const store = new SqliteSettingsStore(anInMemorySchema().schema);

    // Act
    const stored = await store.load();

    // Assert
    expect(stored).toBeNull();
  });

  it('should_keep_the_last_chosen_language_when_the_database_is_opened_again', async () => {
    // Arrange
    const file = aTemporaryDatabaseFile();
    try {
      const before = new NodeSqliteDatabase(file.path);
      const first = new SqliteSettingsStore(new SqliteSchema(before));
      await first.save('es');
      await first.save('en');
      before.close();

      // Act
      const after = new NodeSqliteDatabase(file.path);
      const stored = await new SqliteSettingsStore(
        new SqliteSchema(after),
      ).load();
      after.close();

      // Assert
      expect(stored).toBe('en');
    } finally {
      file.cleanUp();
    }
  });

  it('should_return_null_when_no_audio_settings_were_saved', async () => {
    // Arrange
    const store = new SqliteAudioSettingsStore(anInMemorySchema().schema);

    // Act
    const stored = await store.load();

    // Assert
    expect(stored).toBeNull();
  });

  it('restores zero music volume after reopening and preserves audio toggles', async () => {
    const file = aTemporaryDatabaseFile();
    try {
      const before = new NodeSqliteDatabase(file.path);
      const first = new SqliteAudioSettingsStore(new SqliteSchema(before));
      const saved = {
        soundEffectsEnabled: true,
        musicEnabled: true,
        musicVolume: 0,
      };
      await first.save(saved);
      before.close();

      const after = new NodeSqliteDatabase(file.path);
      const second = new SqliteAudioSettingsStore(new SqliteSchema(after));
      try {
        expect(await second.load()).toEqual(saved);
      } finally {
        after.close();
      }
    } finally {
      file.cleanUp();
    }
  });

  it('should_keep_sound_effects_and_music_toggles_when_the_database_is_opened_again', async () => {
    // Arrange
    const file = aTemporaryDatabaseFile();
    try {
      const before = new NodeSqliteDatabase(file.path);
      const first = new SqliteAudioSettingsStore(new SqliteSchema(before));
      await first.save({ soundEffectsEnabled: false, musicEnabled: true });
      await first.save({ soundEffectsEnabled: false, musicEnabled: false });
      before.close();

      // Act
      const after = new NodeSqliteDatabase(file.path);
      const stored = await new SqliteAudioSettingsStore(
        new SqliteSchema(after),
      ).load();
      after.close();

      // Assert
      expect(stored).toEqual({
        soundEffectsEnabled: false,
        musicEnabled: false,
      });
    } finally {
      file.cleanUp();
    }
  });

  it('should_throw_when_a_stored_audio_setting_is_corrupt', async () => {
    // Arrange
    const { db, schema } = anInMemorySchema();
    const store = new SqliteAudioSettingsStore(schema);
    await schema.open();
    await db.run('INSERT INTO settings (key, value) VALUES (?, ?)', [
      'sound_effects',
      'maybe',
    ]);

    // Act & Assert
    await expect(store.load()).rejects.toThrow(
      'Corrupt local data in setting "sound_effects"',
    );
  });
});
