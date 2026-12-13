import { LevelBuilder } from '@domain/content/level-builder';
import { SqliteSchema } from '@adapters/persistence/sqlite-schema';
import {
  type AudioSettings,
  DEFAULT_AUDIO_SETTINGS,
} from '@domain/settings/audio-settings';

import { FitLevelMother } from '../fit-game/fit-level-mother';
import { RecordingAudioPlayer } from '../audio-settings/audio-fakes';
import {
  aTemporaryDatabaseFile,
  NodeSqliteDatabase,
} from '../fakes/node-sqlite-database';
import { AppTestAPI } from './app-test-api';

/** A value no audio setting can hold: the row of a corrupt phone. */
const NOT_A_BOOLEAN = 'maybe';

/**
 * Testing API: the audio settings the app applies and the effects it plays
 * (CU-09, HU05, RF-18). `given` records the settings the phone holds from an
 * earlier launch; `when` loads them on the real SQLite settings (in a
 * temporary file when the app was closed and opened again), plays a Hexa
 * Lines game or drags the music slider; `then` checks the settings the
 * audio player and the settings screen ended with, and the effects played.
 */
export class AppAudioTestAPI extends AppTestAPI {
  private mutedMusicEarlier = false;
  private corruptRow = false;
  private placements = 0;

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

  /** A Hexa Lines game is played until no piece fits, and finished. */
  async whenALinesGamePlaysAndFinishes(): Promise<this> {
    await this.wire().services.loadAudioSettings();
    const game = await this.startLinesGame();
    this.placements = this.playLinesUntilNoPieceFits(game);
    const finishing = game.finishIfOver();
    if (finishing === null) throw new Error('The game is not over');
    await finishing;
    return this;
  }

  /** The player drags the music slider to `percent` without letting it go. */
  whenThePlayerDragsTheMusicVolumeTo(percent: number): this {
    this.wire().services.settings.previewMusicVolume(percent);
    return this;
  }

  /** The player turns the first piece of a Hexa Fit level. */
  async whenAFitPieceIsRotated(): Promise<this> {
    const level = LevelBuilder.fromData(FitLevelMother.aFitLevel());
    this.wireWithFitLevels([level]);
    const game = await this.startFitLevel(level);
    const [piece] = game.view.tray;
    if (piece === undefined) throw new Error('The level has no piece');
    if (game.rotate(piece.id) !== null) {
      throw new Error('The game refused to rotate the piece');
    }
    game.resolutionDone();
    return this;
  }

  /** The player places the first piece of a Hexa Fit level where it fits, and moves it elsewhere if asked. */
  async whenAFitPieceIsPlaced(moveItToo = false): Promise<this> {
    const level = LevelBuilder.fromData(FitLevelMother.aFitLevel());
    this.wireWithFitLevels([level]);
    const game = await this.startFitLevel(level);
    const places = game.view.tray.map((piece) => ({
      piece,
      anchors: game.view.board
        .map(({ coord }) => coord)
        .filter((coord) => game.preview(piece.id, coord).valid),
    }));
    // A piece that fits in two places, so it can be moved.
    const { piece, anchors } =
      places.find(({ anchors: each }) => each.length > 1) ?? {};
    if (piece === undefined || anchors === undefined) {
      throw new Error('No piece of the level fits in two places');
    }
    const [first, second] = anchors;
    if (first === undefined) throw new Error('The piece fits nowhere');
    if (game.place(piece.id, first) !== null) {
      throw new Error('The game refused to place the piece');
    }
    game.resolutionDone();
    if (moveItToo) {
      if (second === undefined) throw new Error('The piece has no other place');
      if (game.place(piece.id, second) !== null) {
        throw new Error('The game refused to move the piece');
      }
    }
    return this;
  }

  thenNoPlacementSoundPlayed(): this {
    expect(this.audioPlayer.effects()).toEqual([]);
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

  /** One move effect for each piece placed, then the defeat: nothing else makes a sound. */
  thenOnlyMoveEffectsPlayedAndTheDefeatCameLast(): this {
    expect(this.placements).toBeGreaterThan(0);
    expect(this.audioPlayer.effects()).toEqual([
      ...Array.from({ length: this.placements }, () => 'move'),
      'defeat',
    ]);
    return this;
  }

  thenTheFitPlacementSoundPlayedTimes(times: number): this {
    expect(this.audioPlayer.effects()).toEqual(
      Array.from({ length: times }, () => 'fit-place'),
    );
    return this;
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
