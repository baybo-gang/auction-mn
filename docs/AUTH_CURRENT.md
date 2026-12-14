# Одоогийн authentication урсгал

Энэ баримт нь шинэ имэйл баталгаажуулалт, нууц үг сэргээх дэлгэцүүдийг хэрэгжүүлсний дараах төлөвийг тэмдэглэв.

## Клиент route ба урсгал

| Route | Файл | Төлөв |
| --- | --- | --- |
| `Login` | `src/screens/auth/LoginScreen.js` | Имэйл/нууц үг, show/hide, алдааны mapping, зочноор үзэх; verified хэрэглэгч stack reset хийж нэвтэрнэ. |
| `Register` | `src/screens/auth/RegisterScreen.js` | Нэр, имэйл, +976 утас, шаардлага шалгах нууц үг/давталт, нөхцөлийн зөвшөөрөл; бүртгэлийн API амжилттай бол OTP руу очно. |
| `VerifyEmail` | `src/screens/auth/VerifyEmailScreen.js` | 6 оронтой кодын нүд, auto-submit, paste, resend countdown; back/гарах үйлдэлд баталгаажуулалт асууна. |
| `ForgotPassword` | `src/screens/auth/ForgotPasswordScreen.js` | Имэйл авч enumeration-safe хүсэлт илгээнэ. |
| `ResetPassword` | `src/screens/auth/ResetPasswordScreen.js` | Нэг route дотор код баталгаажуулах ба шинэ нууц үг тохируулах хоёр үе шаттай. |

Auth route-ууд `App.js`-ийн root stack-д байгаа тул доод tab харагдахгүй. `auction://login`, `register`, `verify-email`, `forgot-password`, `reset-password` deep-link path-ууд тохируулагдсан. Имэйл verification амжилттай бол saved return destination-ийг үргэлжлүүлнэ; өөрөө хадгалагдсан action байхгүй бол `MainTabs` руу reset хийнэ.

## Серверийн API ба хамгаалалт

| Method / path | Үүрэг |
| --- | --- |
| `POST /api/auth/register` | Оролтын утгыг normalize/validate хийж, bcrypt hash-тай `emailVerified=false` хэрэглэгч үүсгээд OTP илгээнэ. |
| `POST /api/auth/login` | Credentials/IP оролдлогыг rate-limit хийнэ; verified төлөвийг token response-д буцаана. |
| `POST /api/auth/verify-email` | OTP хугацаа, hash, оролдлогыг шалгаж баталгаажуулан session олгоно. |
| `POST /api/auth/resend-code` | Verification эсвэл reset кодыг 60 секунд, өдөр тутмын хязгаартай дахин илгээнэ. |
| `POST /api/auth/forgot-password` | Байгаа/байхгүй имэйлд ижил response, доод хугацааны хамгаалалт хэрэглэнэ. |
| `POST /api/auth/verify-password-reset-code` | Reset OTP-г шалгана. |
| `POST /api/auth/reset-password` | Кодыг дахин шалгаад нууц үг солих, `tokenVersion` өсгөж refresh token-уудыг хүчингүй болгоно. |
| `GET /api/auth/me`, `POST /api/auth/refresh` | Session сэргээх. |

Email normalization ба phone normalization/unique index серверт хэрэгжсэн. `emailVerified=false` хэрэглэгч аппыг үзэж болох ч үнийн санал, дуудлагад бүртгүүлэх, бараа үүсгэх зэрэг хамгаалагдсан үйлдлийг клиент болон сервер хаана. Зочин болон баталгаажаагүй хэрэглэгчийн хэтэвчний товчлол нуугдана.

SMTP тохиргоо production-д шаардлагатай: `SMTP_HOST`, `SMTP_PORT` (default 587), `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`. Development үед кодыг server console-д гаргадаг. Хэрэглэгчид raw server error code харуулахгүй; `src/utils/authErrors.js` mapping ашиглана.

## Үлдсэн хязгаарлалт

- SMS/утасны баталгаажуулалт байхгүй; бүртгэлд Монголын 8 оронтой утас шаардлагатай боловч баталгаажуулахгүй.
- Google/Facebook sign-in, бүртгэл устгах, сессийн удирдлага хэрэгжээгүй.
- OTP болон login API-ийн тусгай end-to-end MongoDB integration test-үүд энэ өөрчлөлтөд нэмэгдээгүй; helper/security болон одоо байгаа серверийн тестүүд ажилласан.
- iOS/Android төхөөрөмж дээр гараар харах, SMTP provider-оор бодит имэйл хүргэлт турших боломж энэ шалгалтад байгаагүй.
