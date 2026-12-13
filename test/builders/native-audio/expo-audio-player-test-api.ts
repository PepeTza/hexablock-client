import type { AudioEffectCue } from '@application/ports/audio-player';
import type { AudioSettings } from '@domain/settings/audio-settings';
import { ExpoAudioPlayer } from '@frameworks/audio/expo-audio-player';

import { AudioSettingsMother } from '../audio-settings/audio-settings-mother';
import { EFFECT_CUES } from './all-effect-cues';
import type { FakeNativeAudioHandle } from './fake-native-audio-handle';
import { ScriptedNativeAudioFactory } from './scripted-native-audio-factory';

/** What a settings change records, in plain data. */
interface SettingsPlan {
  readonly musicEnabled: boolean;
  readonly effectsEnabled: boolean;
  readonly musicVolume?: number;
  readonly effectsVolume?: number;
}

/** The music is the first player the adapter creates. */
const MUSIC_PLAYERS = 1;

/** The creation that fails is one of the effects, in the middle of the list. */
function failingHandle(): number {
  return MUSIC_PLAYERS + 3;
}

function firstCue(): AudioEffectCue {
  const [cue] = EFFECT_CUES;
  if (cue === undefined) throw new Error('ExpoAudioPlayerTestAPI: no cues');
  return cue;
}

/** What a later settings change records: only what it changes. */
interface SettingsChange {
  readonly musicEnabled?: boolean;
  readonly musicVolume?: number;
}

/** A percentage becomes the gain of a native player (0 to 1). */
function gainFor(percent: number): number {
  return percent / 100;
}

function settle(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

/**
 * Testing API: the native audio adapter (RF-18, HU05). `given` records the
 * settings the player starts with, the ones it changes to, and the state of
 * the phone; `when` builds the settings with `AudioSettingsMother`, wires the
 * adapter over the fake native module and acts; `then` checks the fake
 * players.
 */
export class ExpoAudioPlayerTestAPI {
  private initial: SettingsPlan = { musicEnabled: true, effectsEnabled: true };
  private later: SettingsChange | null = null;
  private expectedMusicPercent: number | null = null;
  private expectedEffectsPercent: number | null = null;
  private moduleAvailable = true;
  private android = false;
  private creationFails = false;

  private factory = new ScriptedNativeAudioFactory();
  private ran = false;
  private failure: unknown = null;
  private playedByCue: FakeNativeAudioHandle[][] = [];

  // GIVEN
  givenTheDefaultSettings(): this {
    return this;
  }

  givenOnlyTheMusicIsOn(): this {
    this.initial = { musicEnabled: true, effectsEnabled: false };
    return this;
  }

  givenTheMusicIsOffAtVolume(percent: number): this {
    this.initial = {
      musicEnabled: false,
      effectsEnabled: true,
      musicVolume: percent,
    };
    this.expectedMusicPercent = percent;
    return this;
  }

  givenTheVolumes(music: number, effects: number): this {
    this.initial = {
      musicEnabled: true,
      effectsEnabled: true,
      musicVolume: music,
      effectsVolume: effects,
    };
    this.expectedMusicPercent = music;
    this.expectedEffectsPercent = effects;
    return this;
  }

  givenTheEffectsAreOnAtVolumeZero(): this {
    this.initial = {
      musicEnabled: false,
      effectsEnabled: true,
      effectsVolume: 0,
    };
    return this;
  }

  givenTheMusicIsLaterTurnedOff(): this {
    this.later = { ...this.later, musicEnabled: false };
    return this;
  }

  givenTheMusicIsLaterTurnedOn(): this {
    this.later = { ...this.later, musicEnabled: true };
    return this;
  }

  givenTheMusicVolumeIsLater(percent: number): this {
    this.later = { ...this.later, musicVolume: percent };
    this.expectedMusicPercent = percent;
    return this;
  }

  givenNativeAudioIsUnavailable(): this {
    this.moduleAvailable = false;
    return this;
  }

  givenAnAndroidPhone(): this {
    this.android = true;
    return this;
  }

  givenCreatingAPlayerFails(): this {
    this.creationFails = true;
    return this;
  }

  // WHEN
  async whenTheSettingsAreApplied(): Promise<this> {
    await this.start();
    return this;
  }

  async whenThePlayerIsDisposed(): Promise<this> {
    const player = await this.start();
    player.dispose();
    return this;
  }

  async whenTheSettingsAreAppliedAndItIsDisposedBeforeTheyLoad(): Promise<this> {
    const player = this.newPlayer();
    player.applySettings(this.settingsOf(this.initial));
    player.dispose();
    await settle();
    this.ran = true;
    return this;
  }

  async whenAnEffectPlays(): Promise<this> {
    const player = await this.start();
    const cue = firstCue();
    this.playedByCue = [await this.play(() => player.playEffect(cue))];
    return this;
  }

  async whenEveryEffectPlays(): Promise<this> {
    const player = await this.start();
    this.playedByCue = [];
    for (const cue of EFFECT_CUES) {
      this.playedByCue.push(await this.play(() => player.playEffect(cue)));
    }
    return this;
  }

  async whenTheSettingsAreAppliedAndAnEffectPlays(): Promise<this> {
    const player = this.newPlayer();
    try {
      player.applySettings(this.settingsOf(this.initial));
      player.playEffect(firstCue());
    } catch (error) {
      this.failure = error;
    }
    await settle();
    player.dispose();
    this.ran = true;
    return this;
  }

  // THEN
  thenTheMusicLoopsAndPlays(): this {
    this.ensureRan();
    expect(this.music().loop).toBe(true);
    expect(this.music().playing).toBe(true);
    return this;
  }

  thenTheMusicIsMutedAndPaused(): this {
    this.ensureRan();
    expect(this.music().muted).toBe(true);
    expect(this.music().playing).toBe(false);
    expect(this.music().pauseCount).toBe(1);
    return this;
  }

  thenTheMusicIsPausedButNotMuted(): this {
    this.ensureRan();
    expect(this.music().muted).toBe(false);
    expect(this.music().playing).toBe(false);
    return this;
  }

  async whenVictoryPlaysTwice(): Promise<void> {
    const player = await this.start();
    this.initialCount = this.factory.handles().length;
    this.playedByCue = [
      await this.play(() => player.playEffect('victory')),
      await this.play(() => player.playEffect('victory')),
    ];
    player.dispose();
  }

  private initialCount = 0;

  thenVictoryReusesOneDeferredPlayer(): this {
    expect(this.initialCount).toBe(MUSIC_PLAYERS + 6);
    expect(this.factory.handles()).toHaveLength(this.initialCount + 1);
    const victory = this.factory.handles()[this.initialCount];
    expect(victory?.volume).toBe(0.25);
    expect(victory?.playCount).toBe(2);
    return this;
  }

  thenEveryPlayerWasReleased(): this {
    this.ensureRan();
    expect(this.factory.handles().length).toBeGreaterThan(0);
    expect(this.factory.handles().every((handle) => handle.removed)).toBe(true);
    return this;
  }

  thenTheMusicVolumeIsTheChosenOne(): this {
    this.ensureRan();
    expect(this.music().volume).toBe(gainFor(this.requireMusicPercent()));
    return this;
  }

  thenTheMusicWasNotStartedAgain(): this {
    this.ensureRan();
    expect(this.music().playing).toBe(true);
    expect(this.music().playCount).toBe(1);
    return this;
  }

  thenTheEffectsVolumeIsTheChosenOne(): this {
    this.ensureRan();
    const percent = this.expectedEffectsPercent;
    if (percent === null) throw new Error('ExpoAudioPlayerTestAPI: no volume');
    expect(this.effects().length).toBeGreaterThan(0);
    expect(this.effects().every((h) => h.volume === gainFor(percent))).toBe(
      true,
    );
    return this;
  }

  thenTheEffectRewoundAndPlayed(): this {
    this.ensureRan();
    const [played] = this.playedByCue;
    expect(played).toHaveLength(1);
    expect(played?.[0]?.seekTargets).toEqual([0]);
    expect(played?.[0]?.playCount).toBe(1);
    expect(played?.[0]).not.toBe(this.music());
    return this;
  }

  thenEachEffectPlayedOnItsOwnPlayer(): this {
    this.ensureRan();
    expect(this.playedByCue.every((played) => played.length === 1)).toBe(true);
    const distinct = new Set(this.playedByCue.flat());
    expect(distinct.size).toBe(EFFECT_CUES.length);
    expect(distinct.has(this.music())).toBe(false);
    return this;
  }

  thenNoEffectPlayed(): this {
    this.ensureRan();
    expect(this.playedByCue.flat()).toEqual([]);
    return this;
  }

  thenNoPlayerWasCreated(): this {
    this.ensureRan();
    expect(this.factory.handles()).toEqual([]);
    return this;
  }

  thenItStaysSilent(): this {
    this.ensureRan();
    expect(this.failure).toBeNull();
    expect(this.factory.handles().some((handle) => handle.playing)).toBe(false);
    return this;
  }

  private async start(): Promise<ExpoAudioPlayer> {
    const player = this.newPlayer();
    player.applySettings(this.settingsOf(this.initial));
    await settle();
    if (this.later !== null) {
      player.applySettings(this.settingsOf({ ...this.initial, ...this.later }));
      await settle();
    }
    this.ran = true;
    return player;
  }

  private newPlayer(): ExpoAudioPlayer {
    this.factory = new ScriptedNativeAudioFactory({
      android: this.android,
      ...(this.creationFails ? { failingHandle: failingHandle() } : {}),
    });
    const create = this.factory.create;
    return new ExpoAudioPlayer(() =>
      Promise.resolve(this.moduleAvailable ? create : null),
    );
  }

  private settingsOf(plan: SettingsPlan): AudioSettings {
    const volumes = {
      ...(plan.musicVolume === undefined
        ? {}
        : { musicVolume: plan.musicVolume }),
      ...(plan.effectsVolume === undefined
        ? {}
        : { effectsVolume: plan.effectsVolume }),
    };
    if (plan.musicEnabled && plan.effectsEnabled) {
      return AudioSettingsMother.aDefaultAudioSettings(volumes);
    }
    if (plan.musicEnabled) return AudioSettingsMother.withMusicOnly(volumes);
    if (plan.effectsEnabled)
      return AudioSettingsMother.withEffectsOnly(volumes);
    return AudioSettingsMother.withEverythingMuted(volumes);
  }

  /** The players that played while `action` ran (one cue). */
  private async play(action: () => void): Promise<FakeNativeAudioHandle[]> {
    const before = this.factory.handles().map((handle) => handle.playCount);
    action();
    await settle();
    return this.factory
      .handles()
      .filter((handle, index) => handle.playCount > (before[index] ?? 0));
  }

  /** The music is the player that loops: effects never do. */
  private music(): FakeNativeAudioHandle {
    const music = this.factory.handles().find((handle) => handle.loop);
    if (music === undefined) {
      throw new Error(
        'ExpoAudioPlayerTestAPI: the music player was not set up',
      );
    }
    return music;
  }

  private effects(): readonly FakeNativeAudioHandle[] {
    return this.factory.handles().filter((handle) => handle !== this.music());
  }

  private requireMusicPercent(): number {
    if (this.expectedMusicPercent === null) {
      throw new Error('ExpoAudioPlayerTestAPI: no music volume was given');
    }
    return this.expectedMusicPercent;
  }

  private ensureRan(): void {
    if (!this.ran) {
      throw new Error('ExpoAudioPlayerTestAPI: call a when... method first');
    }
  }
}
