import React, { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import BrandLogo from '../../components/BrandLogo';
import AuthScreenLayout from '../../components/AuthScreenLayout';
import FormField from '../../components/FormField';
import LanguageFlagSwitch from '../../components/LanguageFlagSwitch';
import { AppButton, TextButton } from '../../components/ui';
import { radii, spacing, typography } from '../../constants/theme';
import { useAuctionApp } from '../../context/AuctionContext';
import { useUi } from '../../context/UiContext';
import { getAuthErrorMessage } from '../../utils/authErrors';
import { clearReturnTo, resumeReturnTo } from '../../utils/authPrompt';

const authInputWrapStyle = { borderRadius: radii.md, borderWidth: 1 };

export default function LoginScreen({ navigation, route }) {
  const { colors, language, t } = useUi();
  const { login } = useAuctionApp();
  const [email, setEmail] = useState(route?.params?.email || '');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const passwordRef = useRef(null);

  const emailLooksValid = !email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const signIn = async () => {
    if (loading) return;
    if (!emailLooksValid) {
      setErrorMessage(getAuthErrorMessage({ code: 'INVALID_EMAIL' }, language));
      return;
    }
    setLoading(true);
    setErrorMessage('');
    try {
      const user = await login(email.trim().toLowerCase(), password);
      if (user?.emailVerified === false) {
        navigation.reset({
          index: 1,
          routes: [{ name: 'MainTabs' }, { name: 'VerifyEmail', params: { email: user.email, source: 'login' } }],
        });
      } else {
        resumeReturnTo(navigation);
      }
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error, language));
    } finally {
      setLoading(false);
    }
  };

  const browseAsGuest = () => {
    clearReturnTo();
    navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] });
  };

  return (
    <AuthScreenLayout
      navigation={navigation}
      guestAction={{ label: t('auth.guestBrowse'), onPress: browseAsGuest }}
    >
      <View style={styles.logo}>
        <BrandLogo size={64} stacked />
      </View>
      <View style={styles.heading}>
        <Text style={[typography.heading, { color: colors.text }]}>{t('auth.welcome')}</Text>
        <Text style={[typography.body, { color: colors.textMuted }]}>{t('auth.loginPrompt')}</Text>
      </View>

      <View style={styles.fields}>
        <FormField
          label={t('auth.email')}
          value={email}
          onChangeText={value => {
            setEmail(value);
            setErrorMessage('');
          }}
          placeholder="name@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="emailAddress"
          autoComplete="email"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          inputWrapStyle={authInputWrapStyle}
        />
        <FormField
          inputRef={passwordRef}
          label={t('auth.password')}
          value={password}
          onChangeText={value => {
            setPassword(value);
            setErrorMessage('');
          }}
          placeholder={t('auth.password')}
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="password"
          autoComplete="password"
          returnKeyType="go"
          onSubmitEditing={signIn}
          rightIcon={showPassword ? 'eye-off' : 'eye'}
          onRightIconPress={() => setShowPassword(value => !value)}
          secureTextEntry={!showPassword}
          inputWrapStyle={authInputWrapStyle}
        />
      </View>

      <View style={styles.utilityRow}>
        {errorMessage ? (
          <Text accessibilityRole="alert" style={[typography.caption, { color: colors.danger, flex: 1 }]}>
            {errorMessage}
          </Text>
        ) : <View style={styles.spacer} />}
        <TextButton
          label={t('auth.forgotPassword')}
          size="sm"
          onPress={() => navigation.navigate('ForgotPassword', { email })}
        />
      </View>

      <AppButton
        label={t('auth.login')}
        size="lg"
        onPress={signIn}
        loading={loading}
        disabled={!email.trim() || !password.trim()}
        fullWidth
        style={styles.primaryButton}
      />

      <View style={styles.footer}>
        <Text style={[typography.body, { color: colors.textMuted }]}>{t('auth.noAccount')}</Text>
        <TextButton
          label={t('auth.registerLink')}
          size="md"
          onPress={() => navigation.navigate('Register')}
        />
      </View>
      <LanguageFlagSwitch />
    </AuthScreenLayout>
  );
}

const styles = StyleSheet.create({
  logo: { alignItems: 'center', marginBottom: spacing.s2 },
  heading: { gap: spacing.s1, marginBottom: spacing.s2 },
  fields: { gap: spacing.s4 },
  utilityRow: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: spacing.s3 },
  spacer: { flex: 1 },
  primaryButton: { width: '100%' },
  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: spacing.s1, marginTop: spacing.s2 },
});
