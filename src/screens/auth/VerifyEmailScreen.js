import React, { useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import AuthScreenLayout from '../../components/AuthScreenLayout';
import OtpCodeInput from '../../components/OtpCodeInput';
import { AppButton, TextButton } from '../../components/ui';
import { spacing, typography } from '../../constants/theme';
import { useAuctionApp } from '../../context/AuctionContext';
import { useUi } from '../../context/UiContext';
import { getAuthErrorMessage } from '../../utils/authErrors';
import { clearReturnTo, resumeReturnTo } from '../../utils/authPrompt';

export default function VerifyEmailScreen({ navigation, route }) {
  const { colors, language, t } = useUi();
  const { verifyEmail, resendVerificationCode, developmentEmailCode } = useAuctionApp();
  const email = String(route?.params?.email || '').trim().toLowerCase();
  const [developmentCode, setDevelopmentCode] = useState(developmentEmailCode);
  const [code, setCode] = useState(developmentEmailCode.replace(/\D/g, '').slice(0, 6));
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [codeBlocked, setCodeBlocked] = useState(false);
  const verifyingRef = useRef(false);
  const allowExitRef = useRef(false);
  const skipExitPromptRef = useRef(false);

  useEffect(() => navigation.addListener('beforeRemove', event => {
    if (allowExitRef.current || skipExitPromptRef.current) {
      skipExitPromptRef.current = false;
      return;
    }
    event.preventDefault();
    Alert.alert(
      t('auth.verificationRequired'),
      '',
      [
        { text: t('auth.verifyEmail'), style: 'cancel' },
        {
          text: t('auth.guestBrowse'),
          onPress: () => {
            allowExitRef.current = true;
            clearReturnTo();
            navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] });
          },
        },
      ]
    );
  }), [navigation, t]);

  useEffect(() => {
    if (secondsLeft <= 0) return undefined;
    const timer = setTimeout(() => setSecondsLeft(value => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  const verify = async (submittedCode = code) => {
    if (verifyingRef.current || loading || codeBlocked || submittedCode.length !== 6) return;
    verifyingRef.current = true;
    setLoading(true);
    setErrorMessage('');
    try {
      await verifyEmail(email, submittedCode);
      allowExitRef.current = true;
      resumeReturnTo(navigation);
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
      const result = await resendVerificationCode(email);
      setSecondsLeft(60);
      const nextDevelopmentCode = String(result?.developmentCode || '');
      setDevelopmentCode(nextDevelopmentCode);
      setCode(nextDevelopmentCode.replace(/\D/g, '').slice(0, 6));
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

  const leaveForNow = () => {
    navigation.dispatch({ type: 'GO_BACK' });
  };

  const changeEmail = () => {
    skipExitPromptRef.current = true;
    if (route?.params?.source === 'register') {
      navigation.goBack();
    } else {
      navigation.reset({ index: 1, routes: [{ name: 'MainTabs' }, { name: 'Login', params: { email } }] });
    }
  };

  return (
    <AuthScreenLayout navigation={navigation} showBack>
      <View style={styles.iconWrap}>
        <Feather name="mail" size={30} color={colors.primary} />
      </View>
      <View style={styles.heading}>
        <Text style={[typography.heading, { color: colors.text }]}>{t('auth.emailCodeTitle')}</Text>
        <Text style={[typography.body, { color: colors.textMuted }]}>
          {t(developmentCode ? 'auth.devEmailCodeSubtitle' : 'auth.emailCodeSubtitle', {
            email,
            code: developmentCode,
          })}
        </Text>
      </View>
      <OtpCodeInput
        value={code}
        disabled={codeBlocked || loading}
        accessibilityLabel={t('auth.enterCode')}
        onChangeText={value => {
          setCode(value);
          setErrorMessage('');
          if (value.length === 6) verify(value);
        }}
      />
      {errorMessage ? <Text accessibilityRole="alert" style={[typography.caption, { color: colors.danger }]}>{errorMessage}</Text> : null}
      <AppButton
        label={t('auth.verifyCode')}
        size="lg"
        fullWidth
        onPress={() => verify()}
        loading={loading}
        disabled={code.length !== 6 || codeBlocked}
      />
      <TextButton
        label={secondsLeft > 0 ? t('auth.resendIn', { seconds: secondsLeft }) : t('auth.resendCode')}
        size="md"
        disabled={secondsLeft > 0 || resending}
        onPress={resend}
        style={styles.secondaryAction}
      />
      <TextButton label={t('auth.changeEmail')} size="md" onPress={changeEmail} style={styles.secondaryAction} />
      <TextButton label={t('auth.notNow')} size="md" onPress={leaveForNow} style={styles.secondaryAction} />
    </AuthScreenLayout>
  );
}

const styles = StyleSheet.create({
  iconWrap: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(24, 104, 214, 0.1)' },
  heading: { gap: spacing.s2 },
  secondaryAction: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
