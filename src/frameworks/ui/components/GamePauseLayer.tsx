import {
  GameLeaveGuard,
  type PauseLayerStatus,
} from '@adapters/presentation/game-session/game-leave-guard';
import type { GameSessionControls } from '@adapters/presentation/game-session/game-session-controls';
import {
  type NavigationAction,
  usePreventRemove,
} from '@react-navigation/native';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useMessages } from '../i18n/LanguageContext';
import type { GameScreenProps } from '../navigation/game-screen-registry';
import { useServices } from '../services/ServicesContext';
import { ARCILLA_COLORS, ARCILLA_GEOMETRY } from '../theme/arcilla-theme';

import { ArcillaIconButton } from './ArcillaChrome';

function usePauseStatus(controls: GameSessionControls): PauseLayerStatus {
  const subscribe = useCallback(
    (listener: () => void) => controls.onPauseChange(listener),
    [controls],
  );
  return useSyncExternalStore(subscribe, () => {
    if (controls.isFinished) return 'finished';
    return controls.isPaused ? 'paused' : 'playing';
  });
}

interface GamePauseLayerProps extends GameScreenProps {
  readonly controls: GameSessionControls;
}

export function GameHeaderActions({
  controls,
  navigation,
}: Pick<GamePauseLayerProps, 'controls' | 'navigation'>) {
  const t = useMessages();
  const status = usePauseStatus(controls);
  return (
    <View style={styles.actions}>
      {status === 'playing' && (
        <ArcillaIconButton
          icon="pause"
          label={t.pause.pause}
          onPress={() => controls.pause()}
        />
      )}
      <ArcillaIconButton
        icon="settings"
        label={t.navigation.settings}
        onPress={() => navigation.navigate('Settings')}
      />
    </View>
  );
}

export function GamePauseLayer({
  controls,
  navigation,
  route,
}: GamePauseLayerProps) {
  const t = useMessages();
  const { watchBackground } = useServices();
  const status = usePauseStatus(controls);
  const guard = useMemo(
    () => new GameLeaveGuard<NavigationAction>(),
    [controls],
  );
  const subscribeGuard = useCallback(
    (listener: () => void) => guard.subscribe(listener),
    [guard],
  );
  useSyncExternalStore(subscribeGuard, () => guard.snapshot());
  const view = guard.stateFor(status);

  useEffect(() => watchBackground(controls), [controls, watchBackground]);
  useEffect(() => {
    guard.syncStatus(status);
  }, [guard, status]);

  usePreventRemove(view.isRemovalPrevented, ({ data }) => {
    guard.requestLeave(data.action);
  });

  const dispatchedFor = useRef<GameLeaveGuard<NavigationAction> | null>(null);
  useEffect(() => {
    if (!view.approved || dispatchedFor.current === guard) return;
    dispatchedFor.current = guard;
    if (view.pendingAction !== null) {
      navigation.dispatch(view.pendingAction);
    } else {
      navigation.navigate('Home');
    }
  }, [guard, navigation, view.approved, view.pendingAction]);

  if (!view.isVisible) return null;

  const quit = () => {
    void guard.confirmQuit(controls);
  };
  const leaveAnyway = () => guard.leaveAnyway();

  const actions =
    view.mode === 'confirm-leave'
      ? view.canCancel
        ? [
            {
              label: t.common.cancel,
              onPress: () => guard.cancelLeave(),
              primary: true,
            },
            { label: t.pause.confirmLeave, onPress: quit, primary: false },
          ]
        : [
            { label: t.gameResult.retrySave, onPress: quit, primary: false },
            {
              label: t.pause.quitAnyway,
              onPress: leaveAnyway,
              primary: false,
            },
          ]
      : [
          {
            label: t.pause.resume,
            onPress: () => guard.resume(controls),
            primary: true,
          },
          {
            label: t.pause.restart,
            onPress: () => navigation.replace('Variant', route.params),
            primary: false,
          },
          {
            label: t.pause.settings,
            onPress: () => navigation.navigate('Settings'),
            primary: false,
          },
          ...(view.saveFailed
            ? [
                {
                  label: t.gameResult.retrySave,
                  onPress: quit,
                  primary: false,
                },
                {
                  label: t.pause.quitAnyway,
                  onPress: leaveAnyway,
                  primary: false,
                },
              ]
            : [{ label: t.pause.quit, onPress: quit, primary: false }]),
        ];

  return (
    <View style={styles.overlay} accessibilityViewIsModal>
      <View style={styles.menu}>
        <Text accessibilityRole="header" style={styles.title}>
          {view.mode === 'confirm-leave' ? t.pause.leavePrompt : t.pause.paused}
        </Text>
        {view.saveFailed && (
          <Text accessibilityRole="alert" style={styles.warning}>
            {t.gameResult.saveFailed}
          </Text>
        )}
        {actions.map(({ label, onPress, primary }) => (
          <Pressable
            key={label}
            accessibilityRole="button"
            accessibilityState={{ disabled: view.quitting }}
            disabled={view.quitting}
            onPress={onPress}
            style={({ pressed }) => [
              styles.action,
              primary && styles.primaryAction,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text
              style={[styles.actionText, primary && styles.primaryActionText]}
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ARCILLA_COLORS.pauseOverlay,
    zIndex: 20,
  },
  menu: {
    minWidth: 260,
    padding: 20,
    borderRadius: 24,
    backgroundColor: ARCILLA_COLORS.surfaceCream,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: ARCILLA_COLORS.controlEdge,
    gap: 10,
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    color: ARCILLA_COLORS.contentPrimary,
    textAlign: 'center',
    marginBottom: 4,
  },
  warning: {
    fontSize: 13,
    fontWeight: '600',
    color: ARCILLA_COLORS.contentPrimary,
    textAlign: 'center',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: ARCILLA_COLORS.surfaceCreamWarm,
    borderWidth: 1,
    borderColor: ARCILLA_COLORS.goldStarBorder,
  },
  action: {
    minHeight: ARCILLA_GEOMETRY.minimumTouchTarget,
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: ARCILLA_COLORS.surfaceCreamWarm,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    borderColor: ARCILLA_COLORS.surfaceCreamBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryAction: {
    backgroundColor: ARCILLA_COLORS.primaryPillStart,
    borderColor: ARCILLA_COLORS.cardDarkClayBorder,
  },
  actionText: {
    fontSize: 16,
    fontWeight: '800',
    color: ARCILLA_COLORS.contentPrimary,
  },
  primaryActionText: {
    color: ARCILLA_COLORS.contentInverse,
  },
  buttonPressed: {
    transform: [{ translateY: 1 }],
    opacity: 0.9,
  },
});
