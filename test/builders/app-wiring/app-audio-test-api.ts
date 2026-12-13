import { SqliteSchema } from '@adapters/persistence/sqlite-schema';
import {
  type AudioSettings,
  DEFAULT_AUDIO_SETTINGS,
} from '@domain/settings/audio-settings';

import { RecordingAudioPlayer } from '../audio-settings/audio-fakes';
import {
  aTemporaryDatabaseFile,
  NodeSqliteDatabase,
} from '../fakes/node-sqlite-database';
import { AppTestAPI } from './app-test-api';

/** A value no audio setting can hold: the row of a corrupt phone. */
const NOT_A_BOOLEAN = 'maybe';

/**
 * Testing API: the audio settings the app applies
 * (CU-09, HU05, RF-18). `given` records the settings the phone holds from an
 * earlier launch; `when` loads them on the real SQLite settings (in a
 * temporary file when the app was closed and opened again) or drags the
 * music slider; `then` checks the settings the audio player and the settings
 * screen ended with. The effects a game plays are in each move's result,
 * checked by the presenter tests.
 */
export class AppAudioTestAPI extends AppTestAPI {
  private mutedMusicEarlier = false;
  private corruptRow = false;

  /** The app was closed after the player muted the music, and opened again. */
  givenThePlayerMutedMusicInAnEarlierLaunch(): this {
    this.mutedMusicEarlier = true;
    return this;
  }

  givenTheStoredAudioSettingsAreCorrupt(): this {
    this.corruptRow = true;
    return this;
  }

  /** The app loads the saved audio toggles before its first screen. */
  async whenTheAppLoadsTheAudioSettings(): Promise<this> {
    if (this.mutedMusicEarlier) {
      await this.loadAfterAnEarlierLaunch();
      return this;
    }
    if (this.corruptRow) await this.storeACorruptSetting();
    await this.wire().services.loadAudioSettings();
    return this;
  }

  /** The player drags the music slider to `percent` without letting it go. */
  whenThePlayerDragsTheMusicVolumeTo(percent: number): this {
    this.wire().services.settings.previewMusicVolume(percent);
    return this;
  }

  thenMusicIsOffAndSoundEffectsOn(): this {
    return this.thenTheSettingsAre({
      ...DEFAULT_AUDIO_SETTINGS,
      soundEffectsEnabled: true,
      musicEnabled: false,
    });
  }

  thenBothSoundsAreOn(): this {
    return this.thenTheSettingsAre(DEFAULT_AUDIO_SETTINGS);
  }

  thenTheAudioPlayerPlaysTheMusicAt(percent: number): this {
    expect(this.audioPlayer.current()?.musicVolume).toBe(percent);
    return this;
  }

  /** The audio player and the settings screen hold the same settings. */
  private thenTheSettingsAre(settings: AudioSettings): this {
    expect(this.audioPlayer.current()).toEqual(settings);
    expect(this.theApp().services.settings.audioSettings).toEqual(settings);
    return this;
  }

  /** The first launch mutes the music; a second one loads from the same file. */
  private async loadAfterAnEarlierLaunch(): Promise<void> {
    const file = aTemporaryDatabaseFile();
    try {
      const firstLaunch = new NodeSqliteDatabase(file.path);
      let refusal: string | null;
      try {
        const earlier = this.wire({
          database: firstLaunch,
          audioPlayer: new RecordingAudioPlayer(),
        });
        await earlier.services.loadAudioSettings();
        refusal = await earlier.services.settings.toggleMusic();
      } finally {
        firstLaunch.close();
      }
      if (refusal !== null)
        throw new Error(`Muting the music failed: ${refusal}`);
      const secondLaunch = new NodeSqliteDatabase(file.path);
      try {
        await this.wire({
          database: secondLaunch,
        }).services.loadAudioSettings();
      } finally {
        secondLaunch.close();
      }
    } finally {
      file.cleanUp();
    }
  }

  private async storeACorruptSetting(): Promise<void> {
    await new SqliteSchema(this.database).open();
    await this.database.run('INSERT INTO settings (key, value) VALUES (?, ?)', [
      'sound_effects',
      NOT_A_BOOLEAN,
    ]);
  }
}
