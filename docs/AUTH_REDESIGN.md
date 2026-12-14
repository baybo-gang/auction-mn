# Authentication redesign

## Урсгал

**Өмнө:** Нэвтрэх → (шууд) Home; Бүртгүүлэх → бүртгэл болон session шууд үүсэх. OTP, recovery route байгаагүй.

**Одоо:** Нэвтрэх → verified бол `MainTabs` + `returnTo`; verified биш бол `VerifyEmail`. Бүртгүүлэх → мэдээлэл, утас, нөхцөлийн зөвшөөрөл → 6 оронтой имэйл OTP → `MainTabs` эсвэл хадгалсан `returnTo`. Нууц үг мартсан → ижил хариутай хүсэлт → OTP → шинэ нууц үг, давталт → амжилтын мэдэгдэл → урьдчилан бөглөсөн имэйлтэй Нэвтрэх.

## Өөрчилсөн дэлгэц ба route

- `Login`: show/hide нууц үг, нэгтгэсэн нэвтрэлтийн алдаа, forgot/register холбоос, зочноор үзэх; Android back exit prompt.
- `Register`: нэр (2–40), имэйл, +976 утас (8 орон), нууц үг/давталт, шаардлагын төлөв, terms/privacy зөвшөөрөл. `EMAIL_TAKEN` үед нэвтрэх сонголттой мэдэгдэл.
- `VerifyEmail`: 6 нүдтэй, paste болон auto-submit-тэй OTP, cooldown/resend, кодын хугацаа/оролдын алдаа, бүртгэл рүү буцаж имэйл өөрчлөх, back confirmation.
- `ForgotPassword`, `ResetPassword`: enumeration-safe хүсэлт, OTP баталгаажуулалт, шинэ нууц үг.
- Root auth routes: `Login`, `Register`, `VerifyEmail`, `ForgotPassword`, `ResetPassword`; guest/verified/unverified route reset болон `returnTo` хамгаалалт.
- Баталгаажаагүй хэрэглэгч Home үзэж болно. Оролцох, санал өгөх, бараа үүсгэхэд verification UI guard болон server-side guard хэрэглэнэ; AppShell verification banner үзүүлнэ.

## Серверийн endpoint

`POST /api/auth/register`, `/login`, `/verify-email`, `/resend-code`, `/forgot-password`, `/verify-password-reset-code`, `/reset-password`, мөн `GET /api/auth/me`, `POST /api/auth/refresh`.

OTP нь hash-аар хадгалагдана, хугацаа 10 минут, 5 буруу оролдлого, resend 60 секунд ба өдөрт хязгаартай. Reset амжилттай бол `tokenVersion` өсгөж refresh token-уудыг хүчингүй болгоно. Production email delivery тохиргоогүй бол register/resend алдаа буцаана; development код server console-д гардаг. SMTP env: `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`.

## Алдааны кодын Монгол mapping

| Код | Хэрэглэгчид харагдах текст |
| --- | --- |
| `INVALID_CREDENTIALS` | Имэйл эсвэл нууц үг буруу байна. |
| `ACCOUNT_SUSPENDED` | Таны данс түр хаагдсан байна. Дэмжлэгтэй холбогдоно уу. |
| `ACCOUNT_NOT_VERIFIED` | Имэйлээ баталгаажуулна уу. |
| `EMAIL_TAKEN` | Энэ имэйл бүртгэлтэй байна. |
| `PHONE_TAKEN` | Энэ утасны дугаар бүртгэлтэй байна. |
| `INVALID_NAME` | Нэр 2–40 тэмдэгт байх ёстой. |
| `INVALID_EMAIL` | И-мэйл хаягаа зөв оруулна уу. |
| `INVALID_PHONE` | Утасны дугаараа зөв оруулна уу. |
| `OTP_INVALID` | Код буруу байна; боломжтой үед үлдсэн оролдлогыг харуулна. |
| `OTP_EXPIRED` | Кодын хугацаа дууслаа. Шинэ код илгээнэ үү. |
| `OTP_ATTEMPTS_EXCEEDED` | Оролдох тоо дууслаа. Шинэ код авна уу. |
| `OTP_RESEND_TOO_SOON` | Шинэ код авахын тулд түр хүлээнэ үү. |
| `RATE_LIMITED` | Олон удаа буруу оруулсан тул дахин оролдоно уу; сервер retry хугацаа өгвөл минутаар харуулна. |
| `WEAK_PASSWORD` | Нууц үг 8-аас дээш тэмдэгттэй, үсэг ба тоо агуулсан байна. |
| `NETWORK_ERROR` | Интернэт холболтоо шалгаад дахин оролдоно уу. |
| `EMAIL_DELIVERY_UNAVAILABLE` | Имэйл илгээх боломжгүй байна. Түр хүлээгээд дахин оролдоно уу. |
| `SESSION_EXPIRED` | Сессийн хугацаа дууслаа. Дахин нэвтэрнэ үү. |
| `UNKNOWN_ERROR` | Алдаа гарлаа. Дахин оролдоно уу. |

## QA

Амжилттай:

- `npm run typecheck`
- `npm run lint:i18n`
- `node --test server/authSecurity.test.cjs src/utils/navigationState.test.cjs src/utils/auctionRules.test.cjs` — 13 тест
- `npm run test:phase1` — 7 тест
- `npm run test:rules` — 5 тест
- `npm run test:hotfix11` — 12 тест; login enumeration, forgot-password и reset-ийн дараах хуучин refresh token-ийг мөн шалгана
- `npx expo export --platform ios --output-dir /tmp/auction-app-ios-export` — iOS bundle амжилттай

Төхөөрөмж дээр 390×844, 320×568, 768×1024, том font, dark/light, MN/EN харагдацыг гараар шалгаагүй. SMTP-ээр бодит код хүргэлт болон OTP UI урсгалыг төхөөрөмж дээр шалгаагүй.

## Үлдсэн эрсдэл ба шийдвэр

- SMS verification болон Google/Facebook sign-in хойшлогдсон.
- Бүртгэл устгах болон session/device management хийгдээгүй.
- Workspace Git repository биш тул `git diff --stat` гаргах боломжгүй байв.
