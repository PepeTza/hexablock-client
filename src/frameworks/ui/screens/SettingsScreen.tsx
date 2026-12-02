import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import type { SettingsViewModel } from '@adapters/presentation/settings/settings-presenter';
import type { Language } from '@domain/settings/language';

import { useLanguage } from '../i18n/LanguageContext';
import { useServices } from '../services/ServicesContext';

/**
 * Settings screen (CU-09), a Humble View: shows the languages and audio
 * toggles from `SettingsPresenter` and forwards player changes. Every text
 * switches as soon as the use case announces the change (HU06), and audio
 * settings persist on the device (HU05).
 */
export function SettingsScreen() {
  const { settings } = useServices();
  const language = useLanguage();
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
    <View style={styles.container}>
      <Text accessibilityRole="header" style={styles.title}>
        {viewModel.audioTitle}
      </Text>
      <View style={styles.toggleRow}>
        <Text style={styles.toggleLabel}>{viewModel.soundEffectsLabel}</Text>
        <Switch
          accessibilityLabel={viewModel.soundEffectsLabel}
          value={viewModel.soundEffectsEnabled}
          onValueChange={() => void toggleSoundEffects()}
        />
      </View>
      <View style={styles.toggleRow}>
        <Text style={styles.toggleLabel}>{viewModel.musicLabel}</Text>
        <Switch
          accessibilityLabel={viewModel.musicLabel}
          value={viewModel.musicEnabled}
          onValueChange={() => void toggleMusic()}
        />
      </View>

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
          style={[styles.option, option.selected && styles.optionSelected]}
        >
          <Text
            style={[
              styles.optionLabel,
              option.selected && styles.optionLabelSelected,
            ]}
          >
            {option.label}
          </Text>
        </Pressable>
      ))}
      {error !== null ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
    gap: 12,
    backgroundColor: '#f8fafc',
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#0f172a',
    marginTop: 4,
    marginBottom: 4,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
  },
  toggleLabel: {
    fontSize: 16,
    color: '#0f172a',
  },
  option: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
  },
  optionSelected: {
    borderColor: '#1e293b',
    backgroundColor: '#1e293b',
  },
  optionLabel: {
    fontSize: 16,
    color: '#0f172a',
  },
  optionLabelSelected: {
    color: '#ffffff',
    fontWeight: '600',
  },
  error: {
    fontSize: 14,
    color: '#b91c1c',
  },
});
