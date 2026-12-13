import type { Either } from '@application/common/either';
import { LoadAudioSettingsUseCase } from '@application/use-cases/load-audio-settings';
import { UpdateAudioSettingsUseCase } from '@application/use-cases/update-audio-settings';
import {
  DEFAULT_AUDIO_SETTINGS,
  type AudioSettings,
} from '@domain/settings/audio-settings';

import { RecordingEventBus } from '../fakes/recording-event-bus';
import {
  InMemoryAudioSettingsStore,
  RecordingAudioPlayer,
} from './audio-fakes';

/** What the player had stored: sound effects off, music on. */
const STORED: AudioSettings = {
  ...DEFAULT_AUDIO_SETTINGS,
  soundEffectsEnabled: false,
  musicEnabled: true,
};

/**
 * Testing API: loading the audio settings when the app starts (CU-09 A1,
 * HU05). `given` records whether the player stored settings; `when` loads
 * them with `LoadAudioSettingsUseCase` into the store and player fakes;
 * `then` checks the settings returned and applied.
 */
export class LoadAudioSettingsTestAPI {
  private settingsWereStored = false;
  private readonly player = new RecordingAudioPlayer();
  private outcome: Either<Error, AudioSettings> | undefined;

  /** Names the starting condition: the first launch. */
  givenNothingWasStored(): this {
    return this;
  }

  givenThePlayerTurnedOffTheSoundEffects(): this {
    this.settingsWereStored = true;
    return this;
  }

  async whenTheAudioSettingsAreLoaded(): Promise<this> {
    const settings = new InMemoryAudioSettingsStore();
    if (this.settingsWereStored) settings.holding(STORED);
    this.outcome = await new LoadAudioSettingsUseCase({
      settings,
      audio: this.player,
    }).execute();
    return this;
  }

  thenTheDefaultSettingsAreApplied(): this {
    return this.applied(DEFAULT_AUDIO_SETTINGS);
  }

  thenTheStoredSettingsAreApplied(): this {
    return this.applied(STORED);
  }

  private applied(expected: AudioSettings): this {
    if (this.outcome === undefined) {
      throw new Error(
        'LoadAudioSettingsTestAPI: call whenTheAudioSettingsAreLoaded()',
      );
    }
    expect(
      this.outcome.fold(
        () => null,
        (loaded) => loaded,
      ),
    ).toEqual(expected);
    expect(this.player.current()).toEqual(expected);
    return this;
  }
}

/**
 * Testing API: the player changes the audio settings (CU-09 step 3, HU05,
 * RF-18). Every scenario starts from the default settings stored. `given`
 * records whether saving fails; `when` sends the change to
 * `UpdateAudioSettingsUseCase` with the store, player and event bus fakes;
 * `then` checks what was stored, applied and announced, and the refusals.
 */
export class UpdateAudioSettingsTestAPI {
  private savingFails = false;
  private readonly settings = new InMemoryAudioSettingsStore();
  private readonly player = new RecordingAudioPlayer();
  private readonly events = new RecordingEventBus();
  private change: AudioSettings | undefined;
  private outcome: Either<Error, AudioSettings> | undefined;
  private failure: unknown;

  /** Names the starting condition: every scenario starts from these. */
  givenTheDefaultSettingsAreStored(): this {
    return this;
  }

  givenSavingFails(): this {
    this.savingFails = true;
    return this;
  }

  async whenThePlayerTurnsOffTheSoundEffectsAndTheMusic(): Promise<this> {
    return this.changing({
      ...DEFAULT_AUDIO_SETTINGS,
      soundEffectsEnabled: false,
      musicEnabled: false,
    });
  }

  async whenThePlayerSetsTheMusicVolumeTo(musicVolume: number): Promise<this> {
    return this.changing({ ...DEFAULT_AUDIO_SETTINGS, musicVolume });
  }

  async whenThePlayerSetsTheEffectsVolumeTo(
    effectsVolume: number,
  ): Promise<this> {
    return this.changing({ ...DEFAULT_AUDIO_SETTINGS, effectsVolume });
  }

  async whenThePlayerSetsTheVolumes(
    musicVolume: number,
    effectsVolume: number,
  ): Promise<this> {
    return this.changing({
      ...DEFAULT_AUDIO_SETTINGS,
      musicVolume,
      effectsVolume,
    });
  }

  thenTheChangeIsSavedAppliedAndAnnounced(): this {
    const change = this.theChange();
    expect(
      this.theOutcome().fold(
        () => null,
        (saved) => saved,
      ),
    ).toEqual(change);
    expect(this.settings.stored()).toEqual(change);
    expect(this.player.current()).toEqual(change);
    expect(this.events.events()).toEqual([
      { type: 'AudioSettingsChanged', settings: change },
    ]);
    return this;
  }

  thenNothingChanges(): this {
    this.theChange();
    expect(this.settings.stored()).toEqual(DEFAULT_AUDIO_SETTINGS);
    expect(this.player.current()).toBeNull();
    expect(this.events.events()).toEqual([]);
    return this;
  }

  thenTheVolumeIsRefused(): this {
    const error = this.theOutcome().fold(
      (refusal) => refusal,
      () => null,
    );
    expect(error).toBeInstanceOf(RangeError);
    return this;
  }

  thenItFailsWith(message: string): this {
    this.theChange();
    expect(this.failure).toEqual(new Error(message));
    return this;
  }

  private async changing(change: AudioSettings): Promise<this> {
    this.change = change;
    this.settings.holding(DEFAULT_AUDIO_SETTINGS);
    if (this.savingFails) this.settings.failSavingWith(new Error('disk full'));
    const useCase = new UpdateAudioSettingsUseCase({
      settings: this.settings,
      audio: this.player,
      events: this.events,
    });
    try {
      this.outcome = await useCase.execute(change);
    } catch (error) {
      this.failure = error;
    }
    return this;
  }

  private theChange(): AudioSettings {
    if (this.change === undefined) {
      throw new Error('UpdateAudioSettingsTestAPI: call a when method first');
    }
    return this.change;
  }

  private theOutcome(): Either<Error, AudioSettings> {
    this.theChange();
    if (this.outcome === undefined) {
      throw new Error('UpdateAudioSettingsTestAPI: the update threw');
    }
    return this.outcome;
  }
}
