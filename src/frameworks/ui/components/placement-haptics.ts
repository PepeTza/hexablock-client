import { ImpactFeedbackStyle, impactAsync } from 'expo-haptics';
import { getItemAsync, setItemAsync } from 'expo-secure-store';
import { Platform, Vibration } from 'react-native';

const KEY = 'hexahub.placement-haptics';
let enabled: boolean | undefined;
let loading: Promise<boolean> | undefined;
let lastWrite = Promise.resolve();

export function readPlacementHaptics(): Promise<boolean> {
  if (enabled !== undefined) return Promise.resolve(enabled);
  if (Platform.OS !== 'android' && Platform.OS !== 'ios')
    return Promise.resolve(false);
  loading ??= getItemAsync(KEY)
    .then((value) => (enabled ??= value !== 'off'))
    .catch(() => (enabled ??= true));
  return loading;
}

export function setPlacementHaptics(value: boolean): Promise<void> {
  enabled = value;
  const write = lastWrite.then(() => setItemAsync(KEY, value ? 'on' : 'off'));
  lastWrite = write.catch(() => {});
  return write;
}

type HapticMoment = 'grab' | 'place' | 'reward';

export function playPlacementHaptics(moment: HapticMoment = 'place'): void {
  void readPlacementHaptics()
    .then((active) => {
      if (!active || enabled === false) return;
      if (Platform.OS === 'android') {
        Vibration.vibrate(
          moment === 'grab' ? 16 : moment === 'place' ? 24 : 32,
        );
        return;
      }
      if (Platform.OS === 'ios')
        return impactAsync(
          moment === 'grab'
            ? ImpactFeedbackStyle.Light
            : moment === 'place'
              ? ImpactFeedbackStyle.Soft
              : ImpactFeedbackStyle.Medium,
        );
    })
    .catch(() => {});
}
