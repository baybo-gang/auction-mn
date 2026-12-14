import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import AuthScreenLayout from '../../components/AuthScreenLayout';
import FormField from '../../components/FormField';
import OtpCodeInput from '../../components/OtpCodeInput';
import { AppButton, TextButton } from '../../components/ui';
import { radii, spacing, typography } from '../../constants/theme';
import { useAuctionApp } from '../../context/AuctionContext';
import { useUi } from '../../context/UiContext';
import { getAuthErrorMessage } from '../../utils/authErrors';

const authInputWrapStyle = { borderRadius: radii.md, borderWidth: 1 };

function getPasswordChecks(value) {
  return {
    length: value.length >= 8,
    letter: /[A-Za-z]/.test(value),
    number: /\d/.test(value),
  };
}

export default function ResetPasswordScreen({ navigation, route }) {
  const { colors, language, t } = useUi();
  const { verifyResetCode, completePasswordReset, resendPasswordResetCode } = useAuctionApp();
  const email = String(route?.params?.email || '').trim().toLowerCase();
  const [stage, setStage] = useState('code');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [codeBlocked, setCodeBlocked] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const verifyingRef = useRef(false);
  const passwordChecks = useMemo(() => getPasswordChecks(password), [password]);
  const passwordValid = Object.values(passwordChecks).every(Boolean);
  const passwordsMatch = Boolean(confirmPassword && password === confirmPassword);

  useEffect(() => {
    if (secondsLeft <= 0) return undefined;
    const timer = setTimeout(() => setSecondsLeft(value => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  const verifyCode = async (submittedCode = code) => {
    if (verifyingRef.current || loading || codeBlocked || submittedCode.length !== 6) return;
    verifyingRef.current = true;
    setLoading(true);
    setErrorMessage('');
    try {
      await verifyResetCode(email, submittedCode);
      setStage('password');
    } catch (error) {
      if (error?.code === 'OTP_EXPIRED' || error?.code === 'OTP_ATTEMPTS_EXCEEDED') {
        setCodeBlocked(true);
        setErrorMessage(error.code === 'OTP_EXPIRED' ? t('auth.codeExpired') : getAuthErrorMessage(error, language));
      } else {
        setErrorMessage(getAuthErrorMessage(error, language));
      }
    } finally {
      verifyingRef.current = false;
      setLoading(false);
    }
  };

  const resend = async () => {
    if (resending || secondsLeft > 0) return;
    setResending(true);
    setErrorMessage('');
    try {
      await resendPasswordResetCode(email);
      setSecondsLeft(60);
      setCode('');
      setCodeBlocked(false);
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error, language));
      if (error?.code === 'OTP_RESEND_TOO_SOON') {
        setSecondsLeft(Math.max(1, Number(error?.details?.retryAfterSeconds) || 60));
      }
    } finally {
      setResending(false);
    }
  };

  const reset = async () => {
    if (loading) return;
    if (!passwordValid) {
      setErrorMessage(t('auth.passwordInvalid'));
      return;
    }
    if (!passwordsMatch) {
      setErrorMessage(t('auth.passwordMismatch'));
      return;
    }
    setLoading(true);
    setErrorMessage('');
    try {
      await completePasswordReset(email, code, password);
      Alert.alert(t('auth.passwordResetSuccess'), '', [
        { text: t('auth.login'), onPress: () => navigation.reset({ index: 0, routes: [{ name: 'Login', params: { email } }] }) },
      ]);
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error, language));
    } finally {
      setLoading(false);
    }
  };

  const ruleItems = [
    { key: 'length', label: t('auth.passwordRuleLength') },
    { key: 'letter', label: t('auth.passwordRuleLetter') },
    { key: 'number', label: t('auth.passwordRuleNumber') },
  ];

  return (
    <AuthScreenLayout navigation={navigation} showBack>
      <View style={styles.heading}>
        <Text style={[typography.heading, { color: colors.text }]}>
          {stage === 'code' ? t('auth.passwordReset') : t('auth.newPassword')}
        </Text>
        {stage === 'code' ? (
          <>
            <Text style={[typography.body, { color: colors.textMuted }]}>{t('auth.genericResetSent')}</Text>
            <Text style={[typography.caption, { color: colors.textMuted }]}>{email}</Text>
          </>
        ) : null}
      </View>

      {stage === 'code' ? (
        <>
          <Text style={[typography.caption, { color: colors.textMuted }]}>{t('auth.enterCode')}</Text>
          <OtpCodeInput
            value={code}
            disabled={codeBlocked || loading}
            accessibilityLabel={t('auth.enterCode')}
            onChangeText={value => {
              setCode(value);
              setErrorMessage('');
              if (value.length === 6) verifyCode(value);
            }}
          />
          {errorMessage ? <Text accessibilityRole="alert" style={[typography.caption, { color: colors.danger }]}>{errorMessage}</Text> : null}
          <AppButton
            label={t('auth.verifyCode')}
            size="lg"
            onPress={() => verifyCode()}
            loading={loading}
            disabled={code.length !== 6 || codeBlocked}
            fullWidth
          />
          <TextButton
            label={secondsLeft > 0 ? t('auth.resendIn', { seconds: secondsLeft }) : t('auth.resendCode')}
            size="md"
            disabled={secondsLeft > 0 || resending}
            onPress={resend}
            style={styles.secondaryAction}
          />
        </>
      ) : (
        <>
          <FormField
            label={t('auth.newPassword')}
            value={password}
            onChangeText={value => {
              setPassword(value);
              setErrorMessage('');
            }}
            secureTextEntry={!showPassword}
            rightIcon={showPassword ? 'eye-off' : 'eye'}
            onRightIconPress={() => setShowPassword(value => !value)}
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="newPassword"
            autoComplete="new-password"
            inputWrapStyle={authInputWrapStyle}
          />
          <FormField
            label={t('auth.confirmPassword')}
            value={confirmPassword}
            onChangeText={value => {
              setConfirmPassword(value);
              setErrorMessage('');
            }}
            secureTextEntry={!showConfirmPassword}
            rightIcon={showConfirmPassword ? 'eye-off' : 'eye'}
            onRightIconPress={() => setShowConfirmPassword(value => !value)}
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="newPassword"
            autoComplete="new-password"
            errorText={confirmPassword && !passwordsMatch ? t('auth.passwordMismatch') : ''}
            inputWrapStyle={authInputWrapStyle}
          />
          {password ? (
            <View style={[styles.ruleCard, { backgroundColor: colors.surfaceAlt }]}>
              <Text style={[typography.bodyStrong, { color: colors.text }]}>{t('auth.passwordRulesTitle')}</Text>
              <View style={styles.ruleGrid}>
                {ruleItems.map(item => (
                  <View key={item.key} style={styles.ruleItem}>
                    <Text style={{ color: passwordChecks[item.key] ? colors.primary : colors.textMuted }}>●</Text>
                    <Text style={[typography.caption, { color: colors.textMuted }]}>{item.label}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}
          {errorMessage ? <Text accessibilityRole="alert" style={[typography.caption, { color: colors.danger }]}>{errorMessage}</Text> : null}
          <AppButton label={t('auth.passwordReset')} size="lg" onPress={reset} loading={loading} disabled={loading} fullWidth />
        </>
      )}
    </AuthScreenLayout>
  );
}

const styles = StyleSheet.create({
  heading: { gap: spacing.s2 },
  secondaryAction: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  ruleCard: { borderRadius: radii.lg, padding: spacing.s4, gap: spacing.s3 },
  ruleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s2 },
  ruleItem: { width: '48%', flexDirection: 'row', alignItems: 'center', gap: spacing.s1 },
});
