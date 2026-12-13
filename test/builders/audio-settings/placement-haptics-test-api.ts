import {
  LoadPlacementHapticsUseCase,
  UpdatePlacementHapticsUseCase,
} from '@application/use-cases/placement-haptics';
import { InMemoryHapticsSettingStore } from '@test/builders/audio-settings/audio-fakes';

/** Scenario DSL for `LoadPlacementHapticsUseCase` and `UpdatePlacementHapticsUseCase`. */
export class PlacementHapticsTestAPI {
  private readonly store = new InMemoryHapticsSettingStore();
  private legacyValue: boolean | null = null;
  private hasLegacyReader = false;
  private loaded: boolean | null = null;

  givenTheStoredHapticsIs(enabled: boolean): this {
    void this.store.save(enabled);
    return this;
  }

  givenTheLegacyHapticsChoiceIs(enabled: boolean): this {
    this.hasLegacyReader = true;
    this.legacyValue = enabled;
    return this;
  }

  async whenLoadingPlacementHaptics(): Promise<this> {
    const useCase = new LoadPlacementHapticsUseCase({
      settings: this.store,
      legacyRead: this.hasLegacyReader
        ? () => Promise.resolve(this.legacyValue)
        : undefined,
    });
    const outcome = await useCase.execute();
    if (outcome.isRight()) {
      this.loaded = outcome.value;
    }
    return this;
  }

  async whenUpdatingPlacementHaptics(enabled: boolean): Promise<this> {
    const useCase = new UpdatePlacementHapticsUseCase({ settings: this.store });
    const outcome = await useCase.execute({ enabled });
    if (outcome.isRight()) {
      this.loaded = outcome.value;
    }
    return this;
  }

  thenTheLoadedSettingIs(expected: boolean): this {
    expect(this.loaded).toBe(expected);
    return this;
  }

  thenTheStoreNowHolds(expected: boolean | null): this {
    expect(this.store.stored()).toBe(expected);
    return this;
  }
}
