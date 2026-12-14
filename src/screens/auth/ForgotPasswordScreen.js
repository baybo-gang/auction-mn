import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import AuthScreenLayout from '../../components/AuthScreenLayout';
import FormField from '../../components/FormField';
import { AppButton } from '../../components/ui';
import { radii, spacing, typography } from '../../constants/theme';
import { useAuctionApp } from '../../context/AuctionContext';
import { useUi } from '../../context/UiContext';
import { getAuthErrorMessage } from '../../utils/authErrors';

const authInputWrapStyle = { borderRadius: radii.md, borderWidth: 1 };

export default function ForgotPasswordScreen({ navigation, route }) {
  const { colors, language, t } = useUi();
  const { requestPasswordResetCode } = useAuctionApp();
  const [email, setEmail] = useState(String(route?.params?.email || ''));
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const requestCode = async () => {
    if (loading) return;
    if (!emailValid) {
      setErrorMessage(getAuthErrorMessage({ code: 'INVALID_EMAIL' }, language));
      return;
    }
    setLoading(true);
    setErrorMessage('');
    try {
      await requestPasswordResetCode(email.trim().toLowerCase());
      navigation.navigate('ResetPassword', { email: email.trim().toLowerCase() });
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error, language));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthScreenLayout navigation={navigation} showBack>
      <View style={styles.heading}>
        <Text style={[typography.heading, { color: colors.text }]}>{t('auth.forgotHeading')}</Text>
        <Text style={[typography.body, { color: colors.textMuted }]}>{t('auth.resetIntro')}</Text>
      </View>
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
        returnKeyType="go"
        onSubmitEditing={requestCode}
        inputWrapStyle={authInputWrapStyle}
      />
      {errorMessage ? <Text accessibilityRole="alert" style={[typography.caption, { color: colors.danger }]}>{errorMessage}</Text> : null}
      <AppButton label={t('auth.sendCode')} size="lg" onPress={requestCode} loading={loading} disabled={!email.trim()} fullWidth />
    </AuthScreenLayout>
  );
}

const styles = StyleSheet.create({
  heading: { gap: spacing.s2 },
});
