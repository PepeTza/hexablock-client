import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import type {
  AccountFormFeedback,
  AccountViewModel,
} from '@adapters/presentation/account/account-view-model';

import { useLanguage, useMessages } from '../i18n/LanguageContext';
import { useServices } from '../services/ServicesContext';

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
export function AccountScreen() {
  const { account } = useServices();
  const language = useLanguage();
  const t = useMessages();
  const [viewModel, setViewModel] = useState<AccountViewModel | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [feedback, setFeedback] = useState<AccountFormFeedback>(NO_FEEDBACK);
  const [busy, setBusy] = useState(false);
  const [logoutWarning, setLogoutWarning] = useState<string | null>(null);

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

  const submit = useCallback(
    async (action: 'login' | 'register') => {
      if (busy) return;
      setBusy(true);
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
      setBusy(false);
    },
    [account, busy, password, username],
  );

  const logOut = useCallback(
    async (confirmed: boolean) => {
      setBusy(true);
      setFeedback(NO_FEEDBACK);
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
      setBusy(false);
    },
    [account],
  );

  if (viewModel === null) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator accessibilityLabel={t.account.loading} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text accessibilityRole="header" style={styles.headline}>
        {viewModel.headline}
      </Text>

      {viewModel.status === 'logged-in' && logoutWarning !== null ? (
        <>
          <Text accessibilityRole="alert" style={styles.message}>
            {logoutWarning}
          </Text>
          <Button
            label={t.account.logOutAnyway}
            disabled={busy}
            onPress={() => void logOut(true)}
          />
          <Button
            label={t.common.cancel}
            disabled={busy}
            onPress={() => setLogoutWarning(null)}
          />
        </>
      ) : viewModel.status === 'logged-in' ? (
        <>
          {feedback.message ? (
            <Text accessibilityRole="alert" style={styles.message}>
              {feedback.message}
            </Text>
          ) : null}
          <Button
            label={t.account.logOut}
            disabled={busy}
            onPress={() => void logOut(false)}
          />
        </>
      ) : (
        <>
          <TextInput
            accessibilityLabel={t.account.username}
            placeholder={t.account.username}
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
          <Button
            label={t.account.logIn}
            disabled={busy}
            onPress={() => void submit('login')}
          />
          <Button
            label={t.account.createAccount}
            disabled={busy}
            onPress={() => void submit('register')}
          />
        </>
      )}
      {busy ? (
        <ActivityIndicator accessibilityLabel={t.common.working} />
      ) : null}
    </View>
  );
}

interface ButtonProps {
  readonly label: string;
  readonly disabled: boolean;
  readonly onPress: () => void;
}

function Button({ label, disabled, onPress }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        (pressed || disabled) && styles.buttonPressed,
      ]}
    >
      <Text style={styles.buttonLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f8fafc',
  },
  container: {
    flex: 1,
    padding: 24,
    gap: 12,
    backgroundColor: '#f8fafc',
  },
  headline: {
    fontSize: 18,
    fontWeight: '600',
    color: '#0f172a',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    backgroundColor: '#ffffff',
  },
  fieldError: {
    fontSize: 14,
    color: '#b91c1c',
  },
  message: {
    fontSize: 14,
    color: '#334155',
  },
  button: {
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#1e293b',
  },
  buttonPressed: {
    backgroundColor: '#334155',
  },
  buttonLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
  },
});
