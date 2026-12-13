import { DEFAULT_PLACEMENT_HAPTICS_ENABLED } from '@domain/settings/audio-settings';
import { ImpactFeedbackStyle, impactAsync } from 'expo-haptics';
import { Platform, Vibration } from 'react-native';

let enabled = DEFAULT_PLACEMENT_HAPTICS_ENABLED;

/** Updates the active placement vibration flag when settings load or change. */
export function syncPlacementHaptics(value: boolean): void {
  enabled = value;
}

type HapticMoment = 'grab' | 'place' | 'reward';

export function playPlacementHaptics(moment: HapticMoment = 'place'): void {
  if (!enabled) return;
  if (Platform.OS === 'android') {
    Vibration.vibrate(moment === 'grab' ? 16 : moment === 'place' ? 24 : 32);
    return;
  }
  if (Platform.OS === 'ios') {
    void impactAsync(
      moment === 'grab'
        ? ImpactFeedbackStyle.Light
        : moment === 'place'
          ? ImpactFeedbackStyle.Soft
          : ImpactFeedbackStyle.Medium,
    ).catch(() => {});
  }
}
