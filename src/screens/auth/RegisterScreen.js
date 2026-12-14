import React, { useMemo, useRef, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import AuthScreenLayout from '../../components/AuthScreenLayout';
import FormField from '../../components/FormField';
import LanguageFlagSwitch from '../../components/LanguageFlagSwitch';
import { AppButton, TextButton } from '../../components/ui';
import { radii, sizes, spacing, typography } from '../../constants/theme';
import { useAuctionApp } from '../../context/AuctionContext';
import { useUi } from '../../context/UiContext';
import { getAuthErrorMessage } from '../../utils/authErrors';
import { navigateToInfoSection } from '../../utils/authPrompt';

const authInputWrapStyle = { borderRadius: radii.md, borderWidth: 1 };

function getPasswordChecks(value) {
  return {
    length: value.length >= 8,
    letter: /[A-Za-z]/.test(value),
    number: /\d/.test(value),
  };
}

export default function RegisterScreen({ navigation }) {
  const { colors, language, t } = useUi();
  const { register } = useAuctionApp();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '', phone: '' });
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const nameRef = useRef(null);
  const emailRef = useRef(null);
  const phoneRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmPasswordRef = useRef(null);
  const passwordChecks = useMemo(() => getPasswordChecks(form.password), [form.password]);
  const passwordValid = Object.values(passwordChecks).every(Boolean);
  const passwordsMatch = Boolean(form.confirmPassword && form.password === form.confirmPassword);

  const validateField = (key, value = form[key]) => {
    let message = '';
    if (key === 'name' && (value.trim().length < 2 || value.trim().length > 40)) {
      message = getAuthErrorMessage({ code: 'INVALID_NAME' }, language);
    } else if (key === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
      message = getAuthErrorMessage({ code: 'INVALID_EMAIL' }, language);
    } else if (key === 'phone' && !/^\d{8}$/.test(value.replace(/\D/g, ''))) {
      message = getAuthErrorMessage({ code: 'INVALID_PHONE' }, language);
    } else if (key === 'password' && !Object.values(getPasswordChecks(value)).every(Boolean)) {
      message = t('auth.passwordInvalid');
    } else if (key === 'confirmPassword' && value !== form.password) {
      message = t('auth.passwordMismatch');
    }
    setFieldErrors(current => ({ ...current, [key]: message }));
  };

  const updateField = (key, value) => {
    setForm(current => ({ ...current, [key]: value }));
    setFieldErrors(current => ({ ...current, [key]: '', form: '' }));
  };

  const handleRegister = async () => {
    if (loading || !acceptedTerms) return;
    const errors = {};
    if (form.name.trim().length < 2 || form.name.trim().length > 40) errors.name = getAuthErrorMessage({ code: 'INVALID_NAME' }, language);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errors.email = getAuthErrorMessage({ code: 'INVALID_EMAIL' }, language);
    if (!/^\d{8}$/.test(form.phone.replace(/\D/g, ''))) errors.phone = getAuthErrorMessage({ code: 'INVALID_PHONE' }, language);
    if (!passwordValid) errors.password = t('auth.passwordInvalid');
    if (!passwordsMatch) errors.confirmPassword = t('auth.passwordMismatch');
    setFieldErrors(errors);

    if (Object.keys(errors).length) {
      const firstInvalid = Object.keys(errors)[0];
      const inputRefs = { name: nameRef, email: emailRef, phone: phoneRef, password: passwordRef, confirmPassword: confirmPasswordRef };
      inputRefs[firstInvalid]?.current?.focus();
      return;
    }

    setLoading(true);
    try {
      await register({
        name: form.name,
        email: form.email,
        password: form.password,
        phone: form.phone.replace(/\D/g, ''),
      });
      navigation.navigate('VerifyEmail', {
        email: form.email.trim().toLowerCase(),
        source: 'register',
      });
    } catch (error) {
      if (error?.code === 'EMAIL_TAKEN') {
        Alert.alert(
          t('auth.emailTakenPrompt'),
          getAuthErrorMessage(error, language),
          [
            { text: t('common.cancel'), style: 'cancel' },
            { text: t('auth.login'), onPress: () => navigation.navigate('Login', { email: form.email.trim() }) },
          ]
        );
      } else if (error?.code === 'PHONE_TAKEN') {
        setFieldErrors({ phone: getAuthErrorMessage(error, language) });
        phoneRef.current?.focus();
      } else {
        setFieldErrors({ form: getAuthErrorMessage(error, language) });
      }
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
        <Text style={[typography.bodyStrong, { color: colors.text }]}>{t('auth.registerHeading')}</Text>
      </View>
      <View style={styles.progressRow}>
        <View style={[styles.progressTrack, { backgroundColor: colors.primary }]} />
        <View style={[styles.progressTrack, { backgroundColor: colors.stroke }]} />
        <Text style={[typography.caption, { color: colors.textMuted }]}>{t('auth.registerProgress')}</Text>
      </View>

      <View style={styles.fields}>
        <FormField
          inputRef={nameRef}
          label={t('auth.name')}
          value={form.name}
          onChangeText={value => updateField('name', value)}
          onBlur={() => validateField('name')}
          textContentType="name"
          autoComplete="name"
          returnKeyType="next"
          onSubmitEditing={() => emailRef.current?.focus()}
          errorText={fieldErrors.name}
          inputWrapStyle={authInputWrapStyle}
        />
        <FormField
          inputRef={emailRef}
          label={t('auth.email')}
          value={form.email}
          onChangeText={value => updateField('email', value)}
          onBlur={() => validateField('email')}
          placeholder="name@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="emailAddress"
          autoComplete="email"
          returnKeyType="next"
          onSubmitEditing={() => phoneRef.current?.focus()}
          errorText={fieldErrors.email}
          inputWrapStyle={authInputWrapStyle}
        />
        <View style={styles.phoneGroup}>
          <Text style={[typography.caption, { color: colors.textMuted }]}>{t('auth.phone')}</Text>
          <View style={styles.phoneRow}>
            <View style={[styles.prefix, { backgroundColor: colors.surface, borderColor: colors.stroke }]}>
              <Text style={[typography.bodyStrong, { color: colors.text }]}>{t('auth.phonePrefix')}</Text>
            </View>
            <FormField
              inputRef={phoneRef}
              value={form.phone}
              onChangeText={value => updateField('phone', value.replace(/\D/g, '').slice(0, 8))}
              onBlur={() => validateField('phone')}
              placeholder="99112233"
              keyboardType="number-pad"
              textContentType="telephoneNumber"
              autoComplete="tel-national"
              maxLength={8}
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
              errorText={fieldErrors.phone}
              style={styles.phoneField}
              inputWrapStyle={authInputWrapStyle}
            />
          </View>
        </View>
        <FormField
          inputRef={passwordRef}
          label={t('auth.password')}
          value={form.password}
          onChangeText={value => updateField('password', value)}
          onBlur={() => validateField('password')}
          secureTextEntry={!showPassword}
          rightIcon={showPassword ? 'eye-off' : 'eye'}
          onRightIconPress={() => setShowPassword(value => !value)}
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="newPassword"
          autoComplete="new-password"
          returnKeyType="next"
          onSubmitEditing={() => confirmPasswordRef.current?.focus()}
          errorText={fieldErrors.password}
          inputWrapStyle={authInputWrapStyle}
        />
        <FormField
          inputRef={confirmPasswordRef}
          label={t('auth.confirmPassword')}
          value={form.confirmPassword}
          onChangeText={value => updateField('confirmPassword', value)}
          onBlur={() => validateField('confirmPassword')}
          secureTextEntry={!showConfirmPassword}
          rightIcon={showConfirmPassword ? 'eye-off' : 'eye'}
          onRightIconPress={() => setShowConfirmPassword(value => !value)}
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="newPassword"
          autoComplete="new-password"
          returnKeyType="done"
          onSubmitEditing={handleRegister}
          errorText={fieldErrors.confirmPassword}
          inputWrapStyle={authInputWrapStyle}
        />
      </View>

      {form.password ? (
        <View style={[styles.ruleCard, { backgroundColor: colors.surfaceAlt }]}>
          <Text style={[typography.bodyStrong, { color: colors.text }]}>{t('auth.passwordRulesTitle')}</Text>
          <View style={styles.ruleGrid}>
            {ruleItems.map(item => (
              <View key={item.key} style={styles.ruleItem}>
                <Feather
                  name={passwordChecks[item.key] ? 'check-circle' : 'circle'}
                  size={15}
                  color={passwordChecks[item.key] ? colors.primary : colors.strokeStrong}
                />
                <Text style={[typography.caption, { color: colors.textMuted }]}>{item.label}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      <AppButton
        variant={acceptedTerms ? 'secondary' : 'outline'}
        size="md"
        fullWidth
        accessibilityRole="checkbox"
        accessibilityState={{ checked: acceptedTerms }}
        onPress={() => setAcceptedTerms(value => !value)}
        accessibilityLabel={t('auth.acceptTerms')}
        style={styles.consentRow}
      >
        <View style={styles.consentContent}>
          <View style={[styles.checkbox, { borderColor: acceptedTerms ? colors.primary : colors.strokeStrong, backgroundColor: acceptedTerms ? colors.primary : 'transparent' }]}>
            {acceptedTerms ? <Feather name="check" size={14} color={colors.onPrimary} /> : null}
          </View>
          <Text style={[typography.body, { color: colors.text, flex: 1 }]}>{t('auth.acceptTerms')}</Text>
        </View>
      </AppButton>
      <View style={styles.legalLinks}>
        <TextButton label={t('auth.termsOfUse')} size="sm" onPress={() => navigateToInfoSection(navigation, 'standards')} />
        <Text style={[typography.caption, { color: colors.textMuted }]}>·</Text>
        <TextButton label={t('auth.privacyPolicy')} size="sm" onPress={() => navigateToInfoSection(navigation, 'legal')} />
      </View>
      {fieldErrors.form ? <Text accessibilityRole="alert" style={[typography.caption, { color: colors.danger }]}>{fieldErrors.form}</Text> : null}
      <AppButton
        label={t('auth.continue')}
        size="lg"
        onPress={handleRegister}
        loading={loading}
        disabled={loading || !acceptedTerms}
        fullWidth
      />
      <View style={styles.footer}>
        <Text style={[typography.body, { color: colors.textMuted }]}>{t('auth.hasAccount')}</Text>
        <TextButton label={t('auth.login')} size="md" onPress={() => navigation.navigate('Login')} />
      </View>
      <LanguageFlagSwitch />
    </AuthScreenLayout>
  );
}

const styles = StyleSheet.create({
  heading: { gap: spacing.s1 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.s2 },
  progressTrack: { height: 4, flex: 1, borderRadius: radii.pill },
  fields: { gap: spacing.s4 },
  ruleCard: { borderRadius: radii.lg, padding: spacing.s4, gap: spacing.s3 },
  ruleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s2 },
  ruleItem: { width: '48%', flexDirection: 'row', alignItems: 'center', gap: spacing.s1 },
  phoneGroup: { gap: spacing.s3 },
  phoneRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.s2 },
  prefix: {
    minHeight: sizes.inputHeight,
    paddingHorizontal: spacing.s3,
    borderWidth: 1,
    borderRadius: radii.md,
    justifyContent: 'center',
  },
  phoneField: { flex: 1 },
  consentRow: { width: '100%' },
  consentContent: { flexDirection: 'row', alignItems: 'center', gap: spacing.s3 },
  checkbox: { width: 22, height: 22, borderWidth: 1, borderRadius: radii.sm, alignItems: 'center', justifyContent: 'center' },
  legalLinks: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: spacing.s2 },
  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: spacing.s1, marginTop: spacing.s2 },
});
