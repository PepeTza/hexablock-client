import type { SettingsViewModel } from '@adapters/presentation/settings/settings-presenter';
import type { Language } from '@domain/settings/language';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useState } from 'react';
import {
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
  const [error, setError] = useState<string | null>(null);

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

  const toggleSoundEffects = useCallback(async () => {
    const failure = await settings.toggleSoundEffects();
    setError(failure);
    setViewModel(settings.load());
  }, [settings]);

  const toggleMusic = useCallback(async () => {
    const failure = await settings.toggleMusic();
    setError(failure);
    setViewModel(settings.load());
  }, [settings]);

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
        center={
          <ArcillaWordmark
            gameId="hexa-lines"
            title={t.navigation.settings.toUpperCase()}
            compact
          />
        }
      />

      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.sectionCard}>
          <Text accessibilityRole="header" style={styles.title}>
            {viewModel.audioTitle}
          </Text>
          <View style={styles.toggleRow}>
            <Text style={styles.toggleLabel}>
              {viewModel.soundEffectsLabel}
            </Text>
            <Switch
              accessibilityLabel={viewModel.soundEffectsLabel}
              value={viewModel.soundEffectsEnabled}
              onValueChange={() => void toggleSoundEffects()}
              trackColor={{
                false: ARCILLA_COLORS.toggleOff,
                true: ARCILLA_COLORS.toggleOn,
              }}
              thumbColor={ARCILLA_COLORS.surfaceCream}
            />
          </View>
          <View style={styles.toggleRow}>
            <Text style={styles.toggleLabel}>{viewModel.musicLabel}</Text>
            <Switch
              accessibilityLabel={viewModel.musicLabel}
              value={viewModel.musicEnabled}
              onValueChange={() => void toggleMusic()}
              trackColor={{
                false: ARCILLA_COLORS.toggleOff,
                true: ARCILLA_COLORS.toggleOn,
              }}
              thumbColor={ARCILLA_COLORS.surfaceCream}
            />
          </View>
        </View>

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
  toggleLabel: {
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
