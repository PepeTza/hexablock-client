import type { SettingsViewModel } from '@adapters/presentation/settings/settings-presenter';
import type { Language } from '@domain/settings/language';
import Slider from '@react-native-community/slider';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import { ArcillaBackdrop } from '../components/ArcillaBackdrop';
import {
  ArcillaHeader,
  ArcillaIconButton,
  ArcillaWordmark,
} from '../components/ArcillaChrome';
import {
  readPlacementHaptics,
  setPlacementHaptics,
} from '../components/placement-haptics';
import { useLanguage, useMessages } from '../i18n/LanguageContext';
import type { RootStackParamList } from '../navigation/routes';
import { useServices } from '../services/ServicesContext';
import { arcillaCopy } from '../theme/arcilla-copy';
import { ARCILLA_COLORS, ARCILLA_GEOMETRY } from '../theme/arcilla-theme';

type SettingsScreenProps = Partial<
  NativeStackScreenProps<RootStackParamList, 'Settings'>
>;

/**
 * Settings screen (CU-09), a Humble View: shows the languages and audio
 * toggles from `SettingsPresenter` and forwards player changes. Every text
 * switches as soon as the use case announces the change (HU06), and audio
 * settings persist on the device (HU05).
 */
export function SettingsScreen({ navigation }: SettingsScreenProps = {}) {
  const { settings } = useServices();
  const language = useLanguage();
  const t = useMessages();
  const copy = arcillaCopy(language);
  const [viewModel, setViewModel] = useState<SettingsViewModel>(() =>
    settings.load(),
  );
  const [volumePreview, setVolumePreview] = useState<number | null>(null);
  const [effectsPreview, setEffectsPreview] = useState<number | null>(null);
  const effectsVolumeLabel =
    language === 'es' ? 'Volumen de efectos' : 'Effects volume';
  const audioPending = useRef(false);
  const [savingAudio, setSavingAudio] = useState(false);
  const volumeLabel = language === 'es' ? 'Volumen de música' : 'Music volume';
  const [error, setError] = useState<string | null>(null);

  const [haptics, setHaptics] = useState<boolean>();
  const hapticsLabel =
    language === 'es' ? 'Vibración al colocar' : 'Placement vibration';
  useEffect(() => {
    let mounted = true;
    void readPlacementHaptics().then((value) => {
      if (mounted) setHaptics(value);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Built again when the language changes, so the marks and labels follow it.
  useEffect(() => {
    setViewModel(settings.load());
  }, [language, settings]);

  const choose = useCallback(
    async (chosen: Language) => {
      setError(await settings.changeLanguage(chosen));
    },
    [settings],
  );

  async function updateAudio(action: () => Promise<string | null>) {
    if (audioPending.current) return;
    audioPending.current = true;
    setSavingAudio(true);
    try {
      setError(await action());
      setViewModel(settings.load());
    } finally {
      audioPending.current = false;
      setSavingAudio(false);
    }
  }

  return (
    <View style={styles.root}>
      <ArcillaBackdrop gameId="hexa-lines" />
      <ArcillaHeader
        left={
          navigation?.canGoBack() ? (
            <ArcillaIconButton
              icon="‹"
              label={copy.back}
              onPress={() => navigation.goBack()}
            />
          ) : undefined
        }
        center={<ArcillaWordmark gameId="hexa-lines" title="HexaHUB" compact />}
      />

      <ScrollView contentContainerStyle={styles.container}>
        <Text accessibilityRole="header" style={styles.pageTitle}>
          {t.navigation.settings}
        </Text>
        <View style={styles.sectionCard}>
          <Text accessibilityRole="header" style={styles.title}>
            {viewModel.audioTitle}
          </Text>
          <View style={styles.toggleRow}>
            <Text accessible={false} style={styles.toggleIcon}>
              ♪
            </Text>
            <Text style={styles.toggleLabel}>
              {viewModel.soundEffectsLabel}
            </Text>
            <Switch
              accessibilityLabel={viewModel.soundEffectsLabel}
              value={viewModel.soundEffectsEnabled}
              disabled={savingAudio}
              onValueChange={() =>
                void updateAudio(() => settings.toggleSoundEffects())
              }
              trackColor={{
                false: ARCILLA_COLORS.toggleOff,
                true: ARCILLA_COLORS.toggleOn,
              }}
              thumbColor={ARCILLA_COLORS.surfaceCream}
            />
          </View>
          <View style={styles.toggleRow}>
            <Text accessible={false} style={styles.toggleIcon}>
              ♪
            </Text>
            <Text style={styles.toggleLabel}>{viewModel.musicLabel}</Text>
            <Switch
              accessibilityLabel={viewModel.musicLabel}
              value={viewModel.musicEnabled}
              disabled={savingAudio}
              onValueChange={() =>
                void updateAudio(() => settings.toggleMusic())
              }
              trackColor={{
                false: ARCILLA_COLORS.toggleOff,
                true: ARCILLA_COLORS.toggleOn,
              }}
              thumbColor={ARCILLA_COLORS.surfaceCream}
            />
          </View>
          <View style={[styles.toggleRow, styles.volumeRow]}>
            <View style={styles.volumeHeading}>
              <Text style={styles.toggleLabel}>{volumeLabel}</Text>
              <Text style={styles.volumeValue}>
                {volumePreview ?? viewModel.musicVolume}%
              </Text>
            </View>
            <View style={styles.sliderArea}>
              <View pointerEvents="none" style={styles.sliderTrack}>
                <View
                  style={[
                    styles.sliderFill,
                    { width: `${volumePreview ?? viewModel.musicVolume}%` },
                  ]}
                />
              </View>
              <Slider
                accessibilityLabel={volumeLabel}
                style={styles.slider}
                minimumValue={0}
                maximumValue={100}
                step={1}
                value={viewModel.musicVolume}
                disabled={savingAudio}
                minimumTrackTintColor="transparent"
                maximumTrackTintColor="transparent"
                thumbTintColor={ARCILLA_COLORS.toggleOn}
                tapToSeek
                onValueChange={(value) => {
                  setVolumePreview(value);
                  settings.previewMusicVolume(value);
                }}
                onSlidingComplete={(value) => {
                  void updateAudio(() =>
                    settings.setMusicVolume(value),
                  ).finally(() => {
                    settings.previewMusicVolume(null);
                    setVolumePreview(null);
                  });
                }}
              />
            </View>
          </View>
          <View style={[styles.toggleRow, styles.volumeRow]}>
            <View style={styles.volumeHeading}>
              <Text style={styles.toggleLabel}>{effectsVolumeLabel}</Text>
              <Text style={styles.volumeValue}>
                {effectsPreview ?? viewModel.effectsVolume}%
              </Text>
            </View>
            <View style={styles.sliderArea}>
              <View pointerEvents="none" style={styles.sliderTrack}>
                <View
                  style={[
                    styles.sliderFill,
                    { width: `${effectsPreview ?? viewModel.effectsVolume}%` },
                  ]}
                />
              </View>
              <Slider
                accessibilityLabel={effectsVolumeLabel}
                style={styles.slider}
                minimumValue={0}
                maximumValue={100}
                step={1}
                value={viewModel.effectsVolume}
                disabled={savingAudio}
                minimumTrackTintColor="transparent"
                maximumTrackTintColor="transparent"
                thumbTintColor={ARCILLA_COLORS.toggleOn}
                tapToSeek
                onValueChange={(value) => {
                  setEffectsPreview(value);
                }}
                onSlidingComplete={(value) => {
                  void updateAudio(() =>
                    settings.setEffectsVolume(value),
                  ).finally(() => {
                    setEffectsPreview(null);
                  });
                }}
              />
            </View>
          </View>
        </View>

        {(Platform.OS === 'android' || Platform.OS === 'ios') && (
          <View style={styles.sectionCard}>
            <View style={styles.toggleRow}>
              <Text style={styles.toggleLabel}>{hapticsLabel}</Text>
              <Switch
                accessibilityLabel={hapticsLabel}
                disabled={haptics === undefined}
                value={haptics ?? false}
                onValueChange={(value) => {
                  setHaptics(value);
                  void setPlacementHaptics(value).catch(() =>
                    setError(
                      language === 'es'
                        ? 'No se pudo guardar la vibración.'
                        : 'Could not save vibration.',
                    ),
                  );
                }}
                trackColor={{
                  false: ARCILLA_COLORS.toggleOff,
                  true: ARCILLA_COLORS.toggleOn,
                }}
                thumbColor={ARCILLA_COLORS.surfaceCream}
              />
            </View>
          </View>
        )}
        <View style={styles.sectionCard}>
          <Text accessibilityRole="header" style={styles.title}>
            {viewModel.languageTitle}
          </Text>
          {viewModel.languages.map((option) => (
            <Pressable
              key={option.language}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ checked: option.selected }}
              onPress={() => void choose(option.language)}
              style={({ pressed }) => [
                styles.option,
                option.selected && styles.optionSelected,
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={[
                  styles.optionLabel,
                  option.selected && styles.optionLabelSelected,
                ]}
              >
                {option.label}
              </Text>
              <Text
                accessible={false}
                style={[
                  styles.optionCheck,
                  option.selected && styles.optionLabelSelected,
                ]}
              >
                {option.selected ? '✓' : ''}
              </Text>
            </Pressable>
          ))}
        </View>

        {error !== null ? (
          <View style={styles.errorBanner}>
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: ARCILLA_COLORS.surfaceCream,
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 32,
    gap: 14,
  },
  pageTitle: {
    color: ARCILLA_COLORS.contentPrimary,
    fontSize: 36,
    fontWeight: '900',
    letterSpacing: -0.8,
  },
  sectionCard: {
    backgroundColor: ARCILLA_COLORS.surfaceCream,
    borderColor: ARCILLA_COLORS.surfaceCreamBorder,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderRadius: 24,
    padding: 18,
    gap: 10,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: ARCILLA_COLORS.contentSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  volumeRow: { flexDirection: 'column', alignItems: 'stretch' },
  volumeHeading: { flexDirection: 'row', alignItems: 'center' },
  sliderArea: { justifyContent: 'center' },
  slider: { width: '100%', height: 44 },
  sliderTrack: {
    position: 'absolute',
    left: 16,
    right: 16,
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: ARCILLA_COLORS.surfaceCreamBorder,
  },
  sliderFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: ARCILLA_COLORS.toggleOn,
  },
  volumeValue: {
    minWidth: 44,
    textAlign: 'center',
    fontWeight: '800',
    color: ARCILLA_COLORS.contentPrimary,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: ARCILLA_GEOMETRY.minimumTouchTarget,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: ARCILLA_COLORS.surfaceCreamBorder,
    backgroundColor: ARCILLA_COLORS.surfaceCreamWarm,
  },
  toggleIcon: {
    width: 32,
    textAlign: 'center',
    borderRadius: 8,
    backgroundColor: ARCILLA_COLORS.surfaceCreamBorder,
    color: ARCILLA_COLORS.contentPrimary,
    fontSize: 22,
    marginRight: 10,
  },
  toggleLabel: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: ARCILLA_COLORS.contentPrimary,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: ARCILLA_GEOMETRY.minimumTouchTarget,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    borderColor: ARCILLA_COLORS.controlEdge,
    backgroundColor: ARCILLA_COLORS.controlFaceTop,
  },
  optionSelected: {
    borderColor: ARCILLA_COLORS.cardDarkClayBorder,
    backgroundColor: ARCILLA_COLORS.primaryPillStart,
  },
  pressed: {
    opacity: 0.92,
  },
  optionLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: ARCILLA_COLORS.contentPrimary,
  },
  optionLabelSelected: {
    color: ARCILLA_COLORS.contentInverse,
    fontWeight: '800',
  },
  optionCheck: {
    fontSize: 16,
    fontWeight: '900',
  },
  errorBanner: {
    padding: 12,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: ARCILLA_COLORS.previewInvalid,
    backgroundColor: ARCILLA_COLORS.surfaceCream,
  },
  error: {
    fontSize: 14,
    fontWeight: '600',
    color: ARCILLA_COLORS.previewInvalid,
    textAlign: 'center',
  },
});
