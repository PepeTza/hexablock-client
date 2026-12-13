import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import type {
  AudioEffectCue,
  IAudioPlayer,
} from '@application/ports/audio-player';

import { ARCILLA_COLORS } from '../theme/arcilla-theme';
import { usePrefersReducedMotion } from './ReducedMotionContext';

export interface GameplayReward {
  readonly title: string;
  readonly points?: number;
  readonly accent: string;
  readonly record?: boolean;
  /** Played when the notice appears; the presenter chose it. */
  readonly sound?: AudioEffectCue | null;
  readonly durationMs?: number;
}

const NOTICE_MS = 1380;

/** Shows reward notices one after another, playing each one's sound. */
export function useGameplayReward(audio: Pick<IAudioPlayer, 'playEffect'>) {
  const [reward, setReward] = useState<
    (GameplayReward & { readonly id: number }) | null
  >(null);
  const serial = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pending = useRef<readonly GameplayReward[]>([]);
  const advance = useCallback(
    function next() {
      const [item, ...rest] = pending.current;
      pending.current = rest;
      if (item === undefined) {
        timer.current = undefined;
        setReward(null);
        return;
      }
      setReward({ ...item, id: ++serial.current });
      if (item.sound) audio.playEffect(item.sound);
      timer.current = setTimeout(next, item.durationMs ?? NOTICE_MS);
    },
    [audio],
  );
  const showReward = useCallback(
    (...items: GameplayReward[]) => {
      // Keep a pending record visible even when a fast swipe earns another combo.
      pending.current = [
        ...pending.current.filter((item) => item.record || Boolean(item.sound)),
        ...items,
      ];
      if (timer.current === undefined) advance();
    },
    [advance],
  );
  useEffect(
    () => () => {
      if (timer.current !== undefined) clearTimeout(timer.current);
    },
    [],
  );
  return { reward, showReward };
}

export function GameplayRewardNotice({
  reward,
}: {
  readonly reward: ReturnType<typeof useGameplayReward>['reward'];
}) {
  return (
    <View pointerEvents="none" style={styles.anchor}>
      {reward !== null && <RewardBadge key={reward.id} reward={reward} />}
    </View>
  );
}

function RewardBadge({ reward }: { readonly reward: GameplayReward }) {
  const reduced = usePrefersReducedMotion();
  const opacity = useSharedValue(reduced ? 1 : 0);
  const rise = useSharedValue(reduced ? 0 : 12);
  const pointsScale = useSharedValue(reduced ? 1 : 0.78);
  useEffect(() => {
    if (reduced) return;
    opacity.value = withSequence(
      withTiming(1, { duration: 120 }),
      withDelay(
        Math.max(0, (reward.durationMs ?? NOTICE_MS) - 365),
        withTiming(0, { duration: 225 }),
      ),
    );
    rise.value = withTiming(0, {
      duration: 190,
      easing: Easing.out(Easing.cubic),
    });
    pointsScale.value = withDelay(
      90,
      withSequence(
        withTiming(1.12, { duration: 140 }),
        withTiming(1, { duration: 140 }),
      ),
    );
  }, [opacity, pointsScale, reduced, reward.durationMs, rise]);
  const motion = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: rise.value }],
  }));
  const bump = useAnimatedStyle(() => ({
    transform: [{ scale: pointsScale.value }],
  }));
  return (
    <Animated.View
      accessible
      accessibilityLiveRegion="polite"
      style={[styles.badge, motion]}
    >
      <View style={[styles.banner, { backgroundColor: reward.accent }]}>
        <Text style={styles.title} maxFontSizeMultiplier={1.25}>
          ✦ {reward.title} ✦
        </Text>
      </View>
      {reward.points !== undefined && (
        <Animated.View style={[styles.score, bump]}>
          <Text style={styles.points} maxFontSizeMultiplier={1.35}>
            +{reward.points}
          </Text>
        </Animated.View>
      )}
    </Animated.View>
  );
}

export function BoardRewardPulse({
  x,
  y,
  radius,
}: {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}) {
  const reduced = usePrefersReducedMotion();
  const progress = useSharedValue(0);
  useEffect(() => {
    if (!reduced)
      progress.value = withTiming(1, {
        duration: 390,
        easing: Easing.out(Easing.cubic),
      });
  }, [progress, reduced]);
  const pulse = useAnimatedStyle(() => ({
    opacity: (1 - progress.value) * 0.9,
    transform: [{ scale: 0.72 + progress.value * 0.85 }],
  }));
  if (reduced) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.pulse,
        {
          left: x - radius,
          top: y - radius,
          width: radius * 2,
          height: radius * 2,
          borderRadius: radius,
        },
        pulse,
      ]}
    >
      <Text style={styles.spark}>✦</Text>
      <Text style={[styles.spark, styles.sparkBottom]}>✧</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pulse: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: ARCILLA_COLORS.reward.pulse,
    zIndex: 5,
  },
  spark: {
    color: ARCILLA_COLORS.reward.spark,
    position: 'absolute',
    fontSize: 17,
    top: -11,
    right: -3,
  },
  sparkBottom: { top: undefined, bottom: -10, right: undefined, left: -5 },
  anchor: { alignSelf: 'stretch', height: 0, zIndex: 8 },
  badge: {
    position: 'absolute',
    top: 3,
    left: 12,
    right: 12,
    alignItems: 'center',
  },
  banner: {
    borderWidth: 1.5,
    borderBottomWidth: 3,
    borderColor: ARCILLA_COLORS.reward.bannerBorder,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  title: {
    color: ARCILLA_COLORS.reward.title,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '900',
    textShadowColor: ARCILLA_COLORS.reward.titleShadow,
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  score: {
    marginTop: -3,
    borderRadius: 14,
    backgroundColor: ARCILLA_COLORS.reward.scoreFace,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    borderColor: ARCILLA_COLORS.reward.scoreBorder,
    paddingHorizontal: 20,
  },
  points: {
    color: ARCILLA_COLORS.reward.points,
    fontWeight: '900',
    fontSize: 23,
    fontVariant: ['tabular-nums'],
  },
});
