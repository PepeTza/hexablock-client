import type {
  AccountFormFeedback,
  AccountViewModel,
} from '@adapters/presentation/account/account-view-model';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { ArcillaBackdrop } from '../components/ArcillaBackdrop';
import {
  ArcillaButton,
  ArcillaHeader,
  ArcillaIconButton,
  ArcillaWordmark,
} from '../components/ArcillaChrome';
import { useLanguage, useMessages } from '../i18n/LanguageContext';
import type { RootStackParamList } from '../navigation/routes';
import { useServices } from '../services/ServicesContext';
import { arcillaCopy } from '../theme/arcilla-copy';
import { ARCILLA_COLORS, ARCILLA_GEOMETRY } from '../theme/arcilla-theme';

type AccountScreenProps = Partial<
  NativeStackScreenProps<RootStackParamList, 'Account'>
>;

const NO_FEEDBACK: AccountFormFeedback = {
  done: false,
  message: null,
  fieldErrors: {},
};

/**
 * Account screen (CU-10, CU-11), a Humble View: shows what
 * `AccountPresenter` returns and forwards the form. Logged in, it offers
 * logging out, with a confirmation step when something could not be sent
 * (CU-11 A3); as a guest, logging in or creating an account. The game never
 * waits for this screen (HU30).
 */
export function AccountScreen({ navigation }: AccountScreenProps = {}) {
  const { account } = useServices();
  const language = useLanguage();
  const t = useMessages();
  const copy = arcillaCopy(language);
  const [viewModel, setViewModel] = useState<AccountViewModel | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [feedback, setFeedback] = useState<AccountFormFeedback>(NO_FEEDBACK);
  const [busy, setBusy] = useState(false);
  const [logoutWarning, setLogoutWarning] = useState<string | null>(null);
  // Set at once, unlike `busy`: two taps before the next render still send
  // one request (as `audioPending` in SettingsScreen).
  const pending = useRef(false);

  useEffect(() => {
    let active = true;
    void account.load().then((loaded) => {
      if (active) setViewModel(loaded);
    });
    return () => {
      active = false;
    };
    // The language is a dependency: the headline is rebuilt in it (HU06).
  }, [account, language]);

  // The messages below were built in the previous language, so they are
  // cleared instead of left behind (HU06); the player can ask again.
  useEffect(() => {
    setFeedback(NO_FEEDBACK);
    setLogoutWarning(null);
  }, [language]);

  const submit = useCallback(
    async (action: 'login' | 'register') => {
      if (pending.current) return;
      pending.current = true;
      setBusy(true);
      try {
        const credentials = { username, password };
        const result =
          action === 'login'
            ? await account.login(credentials)
            : await account.register(credentials);
        setFeedback(result);
        if (result.done) {
          setPassword('');
          setViewModel(await account.load());
        }
      } finally {
        pending.current = false;
        setBusy(false);
      }
    },
    [account, password, username],
  );

  const logOut = useCallback(
    async (confirmed: boolean) => {
      if (pending.current) return;
      pending.current = true;
      setBusy(true);
      setFeedback(NO_FEEDBACK);
      try {
        const result = confirmed
          ? await account.confirmLogout()
          : await account.logout();
        if (result.status === 'confirm') setLogoutWarning(result.warning);
        else {
          setLogoutWarning(null);
          setViewModel(result.account);
          if (result.status === 'failed')
            setFeedback({ ...NO_FEEDBACK, message: result.message });
        }
      } finally {
        pending.current = false;
        setBusy(false);
      }
    },
    [account],
  );

  const header = (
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
          title={t.navigation.account.toUpperCase()}
          compact
        />
      }
      right={
        navigation ? (
          <ArcillaIconButton
            icon="⚙"
            label={t.navigation.settings}
            onPress={() => navigation.navigate('Settings')}
          />
        ) : undefined
      }
    />
  );

  if (viewModel === null) {
    return (
      <View style={styles.root}>
        <ArcillaBackdrop gameId="hexa-lines" />
        {header}
        <View style={styles.centered}>
          <View style={styles.card}>
            <ActivityIndicator
              accessibilityLabel={t.account.loading}
              color={ARCILLA_COLORS.primaryPillStart}
            />
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <ArcillaBackdrop gameId="hexa-lines" />
      {header}
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.headline}>
            {viewModel.headline}
          </Text>

          {viewModel.status === 'logged-in' && logoutWarning !== null ? (
            <View style={styles.formStack}>
              <View style={styles.warningBox}>
                <Text accessibilityRole="alert" style={styles.message}>
                  {logoutWarning}
                </Text>
              </View>
              <ArcillaButton
                label={t.account.logOutAnyway}
                disabled={busy}
                onPress={() => void logOut(true)}
              />
              <ArcillaButton
                label={t.common.cancel}
                tone="cream"
                disabled={busy}
                onPress={() => setLogoutWarning(null)}
              />
            </View>
          ) : viewModel.status === 'logged-in' ? (
            <View style={styles.formStack}>
              {feedback.message ? (
                <Text accessibilityRole="alert" style={styles.message}>
                  {feedback.message}
                </Text>
              ) : null}
              <ArcillaButton
                label={t.account.logOut}
                disabled={busy}
                onPress={() => void logOut(false)}
              />
            </View>
          ) : (
            <View style={styles.formStack}>
              <TextInput
                accessibilityLabel={t.account.username}
                placeholder={t.account.username}
                placeholderTextColor={ARCILLA_COLORS.contentSecondary}
                autoCapitalize="none"
                autoCorrect={false}
                value={username}
                onChangeText={setUsername}
                style={styles.input}
              />
              {feedback.fieldErrors.username ? (
                <Text style={styles.fieldError}>
                  {feedback.fieldErrors.username}
                </Text>
              ) : null}
              <TextInput
                accessibilityLabel={t.account.password}
                placeholder={t.account.password}
                placeholderTextColor={ARCILLA_COLORS.contentSecondary}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                value={password}
                onChangeText={setPassword}
                style={styles.input}
              />
              {feedback.fieldErrors.password ? (
                <Text style={styles.fieldError}>
                  {feedback.fieldErrors.password}
                </Text>
              ) : null}
              {feedback.message ? (
                <Text accessibilityRole="alert" style={styles.message}>
                  {feedback.message}
                </Text>
              ) : null}
              <ArcillaButton
                label={t.account.logIn}
                disabled={busy}
                onPress={() => void submit('login')}
              />
              <ArcillaButton
                label={t.account.createAccount}
                tone="cream"
                disabled={busy}
                onPress={() => void submit('register')}
              />
            </View>
          )}
          {busy ? (
            <ActivityIndicator
              accessibilityLabel={t.common.working}
              color={ARCILLA_COLORS.primaryPillStart}
            />
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: ARCILLA_COLORS.surfaceCream,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 32,
  },
  card: {
    width: '100%',
    backgroundColor: ARCILLA_COLORS.surfaceCream,
    borderColor: ARCILLA_COLORS.surfaceCreamBorder,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderRadius: 24,
    padding: 20,
    gap: 14,
  },
  headline: {
    fontSize: 18,
    fontWeight: '800',
    color: ARCILLA_COLORS.contentPrimary,
    textAlign: 'center',
  },
  formStack: {
    gap: 10,
  },
  input: {
    minHeight: ARCILLA_GEOMETRY.minimumTouchTarget,
    borderWidth: 1.5,
    borderColor: ARCILLA_COLORS.surfaceCreamBorder,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 16,
    color: ARCILLA_COLORS.contentPrimary,
    backgroundColor: ARCILLA_COLORS.surfaceCreamWarm,
  },
  fieldError: {
    fontSize: 13,
    fontWeight: '600',
    color: ARCILLA_COLORS.previewInvalid,
  },
  warningBox: {
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: ARCILLA_COLORS.goldStarBorder,
    backgroundColor: ARCILLA_COLORS.surfaceCreamWarm,
  },
  message: {
    fontSize: 14,
    fontWeight: '600',
    color: ARCILLA_COLORS.contentPrimary,
    textAlign: 'center',
  },
});
