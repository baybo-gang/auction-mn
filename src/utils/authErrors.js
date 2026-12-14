const errorMessages = {
  mn: {
    INVALID_CREDENTIALS: 'Имэйл эсвэл нууц үг буруу байна.',
    ACCOUNT_SUSPENDED: 'Таны данс түр хаагдсан байна. Дэмжлэгтэй холбогдоно уу.',
    ACCOUNT_NOT_VERIFIED: 'Имэйлээ баталгаажуулна уу.',
    EMAIL_TAKEN: 'Энэ имэйл бүртгэлтэй байна.',
    PHONE_TAKEN: 'Энэ утасны дугаар бүртгэлтэй байна.',
    INVALID_NAME: 'Нэр 2–40 тэмдэгт байх ёстой.',
    INVALID_EMAIL: 'И-мэйл хаягаа зөв оруулна уу.',
    INVALID_PHONE: 'Утасны дугаараа зөв оруулна уу.',
    OTP_INVALID: 'Код буруу байна.',
    OTP_EXPIRED: 'Кодын хугацаа дууслаа. Шинэ код илгээнэ үү.',
    OTP_ATTEMPTS_EXCEEDED: 'Оролдох тоо дууслаа. Шинэ код авна уу.',
    OTP_RESEND_TOO_SOON: 'Шинэ код авахын тулд түр хүлээнэ үү.',
    RATE_LIMITED: 'Олон удаа буруу оруулсан тул дахин оролдоно уу.',
    WEAK_PASSWORD: 'Нууц үг 8-аас доошгүй тэмдэгттэй, үсэг ба тоо агуулсан байна.',
    NETWORK_ERROR: 'Интернэт холболтоо шалгаад дахин оролдоно уу.',
    EMAIL_DELIVERY_UNAVAILABLE: 'Имэйл илгээх боломжгүй байна. Түр хүлээгээд дахин оролдоно уу.',
    SESSION_EXPIRED: 'Сессийн хугацаа дууслаа. Дахин нэвтэрнэ үү.',
    UNKNOWN_ERROR: 'Алдаа гарлаа. Дахин оролдоно уу.',
  },
  en: {
    INVALID_CREDENTIALS: 'Email or password is incorrect.',
    ACCOUNT_SUSPENDED: 'Your account is temporarily suspended. Contact support.',
    ACCOUNT_NOT_VERIFIED: 'Please verify your email address.',
    EMAIL_TAKEN: 'This email is already registered.',
    PHONE_TAKEN: 'This phone number is already registered.',
    INVALID_NAME: 'Name must be 2–40 characters.',
    INVALID_EMAIL: 'Enter a valid email address.',
    INVALID_PHONE: 'Enter a valid Mongolian phone number.',
    OTP_INVALID: 'The code is incorrect.',
    OTP_EXPIRED: 'The code expired. Request a new code.',
    OTP_ATTEMPTS_EXCEEDED: 'Too many attempts. Request a new code.',
    OTP_RESEND_TOO_SOON: 'Please wait before requesting another code.',
    RATE_LIMITED: 'Too many attempts. Please try again later.',
    WEAK_PASSWORD: 'Password must be at least 8 characters and contain letters and numbers.',
    NETWORK_ERROR: 'Check your internet connection and try again.',
    EMAIL_DELIVERY_UNAVAILABLE: 'Email delivery is unavailable. Please try again later.',
    SESSION_EXPIRED: 'Your session expired. Please sign in again.',
    UNKNOWN_ERROR: 'Something went wrong. Please try again.',
  },
};

export function getAuthErrorMessage(error, language = 'mn') {
  const code = error?.code || error?.message || 'UNKNOWN_ERROR';
  const messages = errorMessages[language] || errorMessages.mn;
  if (code === 'RATE_LIMITED' && Number(error?.details?.retryAfterSeconds) > 0) {
    const minutes = Math.max(1, Math.ceil(Number(error.details.retryAfterSeconds) / 60));
    return language === 'mn'
      ? `Олон удаа буруу оруулсан тул ${minutes} минутын дараа дахин оролдоно уу.`
      : `Too many attempts. Try again in ${minutes} minutes.`;
  }
  if (code === 'OTP_INVALID' && Number.isInteger(error?.details?.remainingAttempts)) {
    return language === 'mn'
      ? `Код буруу байна. Үлдсэн оролдлого: ${error.details.remainingAttempts}.`
      : `The code is incorrect. Attempts remaining: ${error.details.remainingAttempts}.`;
  }
  return messages[code] || messages.UNKNOWN_ERROR;
}

export { errorMessages };
