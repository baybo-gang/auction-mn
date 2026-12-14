# Auction.mn мобайл апп ба серверийн аудит

**Аудитын төрөл:** эх кодын статик шалгалт. Энэ ажилд код, өгөгдлийн сан, `.env`-ийн утгыг өөрчлөөгүй. Бодит хоёр төхөөрөмж, төлбөрийн орчин, үйлдвэрлэлийн сервер дээр туршаагүй.

## 1. Товч дүгнэлт

Апп нь Expo/React Native клиент, Node.js/Express API, MongoDB ашигладаг; MySQL болон WebSocket хэрэгжээгүй. Нэвтрэх, бүртгүүлэх, жагсаалт, барааны дэлгэрэнгүй, бараа оруулах, профайл, мэдэгдэл, хэтэвч, админы зарим үйлдэл байна. Гэвч санал, дуудлагын төлөв, түрийвчний данс сервер дээр атомик баталгааждаггүй бөгөөд үндсэн хадгалалт нь бүхэл төлөв илгээдэг `/api/state` юм. Серверийн нээлттэй CRUD endpoint болон энэ бүхэл төлөвийн хадгалалт нь өмчлөл, төлөв, төлбөрийн талбарыг хэрэглэгч өөрчлөх боломж үлдээж, мөнгө ба эрхийн **Critical** эрсдэл үүсгэнэ. Демо админы нууц үг README ба seed кодод нийтэд ил байна; нууц түлхүүрийн аюулгүй default тохиргоо мөн алга. Иймээс одоогийн хувилбар нь локал дипломын demo-д ажиллах боломжтой ч бодит олон хэрэглэгч, мөнгөн гүйлгээтэй үйлдвэрлэлийн систем гэж үзэх боломжгүй.

## 2. Эрсдэлийн түвшин

- **Critical:** эрхгүй төлөв/мөнгө өөрчлөх, админд нэвтрэх, мөнгөн алдагдалд шууд хүргэх боломж.
- **High:** дуудлагын гол дүрэм, үр дүн, төлбөр найдвартай хэрэгжихгүй.
- **Medium:** ажиллах боломжтой ч хамгаалалт, UX, үйл ажиллагааны шаардлага дутуу.
- **Low:** харагдах байдал, нэршил, цэвэрлэгээ зэрэг бага нөлөөтэй асуудал.

Доорх “байгаа / дутуу / буруу” нь кодод илэрсэн хэрэгжилтийг хэлнэ. Ажиллаж буй сервер, бодит төлбөр дээр туршаагүй тохиолдолд сценарийн хэсэгт “баталгаагүй” гэж тэмдэглэв.

## 3. Бүлэг тус бүрийн олдвор

### 1. Дуудлага худалдааны амьдралын мөчлөг

| ID | Түвшин | Байдал | Асуудал | Нотолгоо | Зөвлөмж |
|---|---|---|---|---|---|
| 1.1 | High | Буруу | `scheduled → approved → ended → sold` төлөвийг клиент `Date.now()` болон 30 секунд тутмын `setInterval`-ээр өөрчилдөг. Серверт cron/job байхгүй тул апп нээлттэй эсэхээс хамаарч шилжилт, ялагчийн төлөв хоцорно. | `src/context/AuctionContext.js`: `applyAuctionLifecycle`, `AuctionProvider` 2007–2013; `src/utils/auctionRules.cjs`: `getLifecycleTransition` | Төлөв шилжүүлэлтийг серверийн цаг, давтагдаж ажиллах job болон transaction дотор хариуцуул. Клиент зөвхөн серверийн төлөвийг харуул. |
| 1.2 | High | Буруу | Ижил дүнтэй саналын эрэмбэ хамгийн сүүлд ирсэн саналд давуу тал өгнө. `createdAt` адил бол stable sort-ын эхний элемент мөн newest-first массивынх байна. “Түрүүлж ирсэн” дүрэм кодод алга. | `src/context/AuctionContext.js`: `getRankedBidCandidates` 89–100 | Серверийн дарааллын дугаар эсвэл transaction timestamp хадгалж tie-break дүрмийг тогтоон тестэл. |
| 1.3 | Critical | Буруу | Админ бараа хасах reducer нь бараатай холбоотой бүртгэл, төлбөрийг устгахдаа барьцааг хэрэглэгчид буцаахгүй; харин аудит/түрийвчний гүйлгээний түүх тусад нь үлдэнэ. | `src/context/AuctionContext.js`: `REMOVE_PRODUCT` 1054–1072 | Цуцлалтын тусгай transaction хийж оролцогч бүрийн барьцааг буцаа; мөнгө, бүртгэл, аудит нэг атомик үйлдэл болго. |
| 1.4 | High | Дутуу | Anti-sniping, борлуулагчийн цуцлалт/хойшлуулалт, дахин товлох үед оролцогч болон барьцаанд үзүүлэх дүрэм байхгүй. | `src/context/AuctionContext.js`: reducer-д `SYNC_LIFECYCLE`, `REVIEW_PRODUCT`, `REMOVE_PRODUCT` бий; server-д cron/job route илрээгүй | Цуцлах, хойшлуулах transition ба refund policy-г бизнесийн дүрэм болгон тогтоож серверт хэрэгжүүл. |
| 1.5 | High | Буруу | Апп 30 секунд тутамд lifecycle тооцдог тул дуусах мөчид клиентүүд өөр цаг, хуучин үнэ дээр ажиллаж болно. Серверийн цагаар синк хийдэг код алга. | `src/context/AuctionContext.js`: 2007–2013; `src/utils/format.js`: 51–88 | Серверийн `now`/offset эсвэл сервер тооцсон `remainingMs` буцаа; дуусах саналыг нэг transaction дотор шийд. |

### 2. Нэвтрэх, бүртгэл, аюулгүй байдал

| ID | Түвшин | Байдал | Асуудал | Нотолгоо | Зөвлөмж |
|---|---|---|---|---|---|
| 2.1 | Medium | Байгаа | Нууц үгийг bcrypt 10 round хэшилдэг; login/register нэг IP-д 15 минутад 20 оролдлого хязгаарласан. Гэхдээ бүртгэлийн серверийн шалгалт зөвхөн имэйлийн формат/давхардлыг шалгаж, утасны давхардлыг шалгахгүй. | `server/mongoApiServer.js`: `hashPasswordIfPlain` 85–93, `authLimiter` 287–293, `/api/auth/register` 327–355 | Утасны normalized unique index нэм; давхар хүсэлт/race-ийг DB constraint-аар хаа. |
| 2.2 | Critical | Буруу | `.env`-д `JWT_SECRET`/`JWT_REFRESH_SECRET` байхгүй үед код нийтэд мэдэгдэх default secret ашиглана. README-д demo admin-ийн нууц үг ил бөгөөд seed-эд админ хэрэглэгч байна. Сервер бүх интерфэйс дээр сонсож, тохиргоог буруу байршуулбал LAN/интернетээс эрсдэлтэй. | `server/mongoApiServer.js` 32–38, 604–605; `src/data/seed.js` 3–14, 349–360; `README.md` 44–47; `.env.example` 13–14 | Үйлдвэрлэлийн горимд урт санамсаргүй хоёр secret заавал шаард; seed demo дансыг production-д хоригло; нийтэд ил болсон demo нууц үгийг хүчингүй болго. |
| 2.3 | High | Буруу | Refresh token 30 хоногийн JWT бөгөөд refresh бүрт шинэ token олгодог ч өмнөх token-ийг серверт хадгалдаггүй/цуцалдаггүй. Logout зөвхөн AsyncStorage-оос арилгана; алдагдсан refresh token хүчинтэй хугацаа дуустал ажиллаж болно. Токенууд Keychain/Keystore биш AsyncStorage-д хадгалагдана. | `server/mongoApiServer.js`: `signRefreshToken`, `/api/auth/refresh` 217–222, 399–415; `src/database/db.js` 54–67, 163–171; `AuctionContext.js` 2076–2079 | Refresh token hash/session ID серверт хадгалж rotation болон revoke хий; мобайлд SecureStore хэрэглэ. |
| 2.4 | High | Дутуу | Утасны дугаар + нууц үгээр нэвтрэх, OTP, нууц үг сэргээх, хуучин нууц үгээр солих урсгал байхгүй. Нэвтрэх зөвхөн и-мэйлээр. | `src/screens/auth/LoginScreen.js`: `email`, `password`, `handleLogin`; `server/mongoApiServer.js`: auth route жагсаалт | OTP provider, хугацаа, нэг удаагийн хэрэглээ, resend rate limit болон нууц үг сэргээх endpoint-ийг тусад нь хэрэгжүүл. |
| 2.5 | Critical | Буруу | `/api/products/:id` GET/PUT нь зөвхөн JWT шалгана, объектын эзэмшигчийг шалгахгүй. Нэвтэрсэн хүн өөр хэрэглэгчийн product-ийг ID-аар авч, body-г бүхэлд нь сольж чадна. `POST` дээр server талын product validation байхгүй. | `server/mongoApiServer.js`: 547–575 | CRUD endpoint бүрт owner/admin authorization болон талбарын schema/transition validation нэм. Одоогоор апп өөрөө `/api/state` ашигладаг нь эдгээр нээлттэй route-ийг аюулгүй болгохгүй. |
| 2.6 | Critical | Буруу | `/api/state` нь бүх domain record-ийг client-ээс авдаг. Ердийн хэрэглэгч өөрийн `payments` record-ийг `awaiting → paid`, amount/checkout field-ийг өөрчилж хадгалж болно; өөрийн product-ийн `status`, үнэ, winner field-ийг серверийн дүрэмгүй өөрчилж болно. `bids` шинээр оруулахад дүн/дуудлага/оролцоог сервер шалгахгүй. | `server/mongoApiServer.js`: `syncCollection` 142–189, `saveFullState` 192–200, `POST /api/state` 500–506; `canWrite` талбарын owner ID л шалгана | Бүхэл snapshot-ийг санхүүгийн authority болгохоо зогсоо. `placeBid`, `join`, `checkout/confirm`, `topup` зэрэг command endpoint-ийг сервер дээр role, ownership, төлөв, provider result-ээр шалгаж, зөвхөн серверийн үүсгэсэн immutable ledger ашигла. |
| 2.7 | High | Буруу | Нэвтрээгүй `GET /api/state` бүх bid, question, seller rating-ийг буцаадаг. Хувь хүний user fields хэсэгчлэн mask хийгдсэн ч bidding activity ба асуултын эзэмшигчийн ID нээлттэй. Мөн `/api/products` auth-той ч бүх төлөвийн барааг буцаана. | `server/mongoApiServer.js`: 428–494, 539–551 | Хувийн/хаалттай мэдээллийг endpoint тус бүрээр authorization хий; зочинд зөвхөн нийтэд харах боломжтой талбар буцаа. |
| 2.8 | High | Буруу | CORS middleware дурын Origin-ийг буцааж, credentials-ийг `true` болгодог. Helmet, HTTPS/TLS тохиргоо байхгүй; JSON body 20 MB хүртэл зөвшөөрсөн. | `server/mongoApiServer.js` 266–285; `package.json` dependencies | Origin allowlist, HTTPS reverse proxy, security headers, body limit ба rate limit-ийг бүх нээлттэй endpoint-д тохируул. |
| 2.9 | Medium | Байгаа | MongoDB query-д SQL байхгүй, тиймээс SQL injection ангиллын эрсдэл энэ репод хамаарахгүй. Гэвч domain payload нь `Mixed` тул өгөгдлийн бүтэц/төрлийн баталгаа байхгүй. | `server/mongoApiServer.js` 42–46, 55–75 | DTO/schema validation, зөвшөөрөгдсөн талбарын allowlist ашигла; Mongo operator утга шууд query filter болж орохгүйг integration тестээр хамгаал. |

### 3. Профайл, данс

| ID | Түвшин | Байдал | Асуудал | Нотолгоо | Зөвлөмж |
|---|---|---|---|---|---|
| 3.1 | Medium | Буруу | Нэр, имэйл, утас, хаяг, төлбөрийн профайлыг хуучин нууц үг/OTP шаардахгүй шинэчилнэ. Серверийн `/api/state` зөвхөн өөрийн эдгээр талбарыг зөвшөөрдөг ч и-мэйл/утас дахин unique эсэхийг шалгахгүй. | `src/screens/user/ProfileScreen.js`: `handleSave` 187–223; `AuctionContext.js`: `updateProfile` 2090–2118; `server/mongoApiServer.js` 111–123 | Имэйл/утас солихыг баталгаажуул; нууц мэдээлэл солиход дахин нэвтрэлт шаардаж, серверт давхардлыг DB constraint-аар хоригло. |
| 3.2 | High | Дутуу | Нууц үг солих, бүх төхөөрөмжөөс гарах, данс устгах/идэвхтэй дуудлага шийдэх урсгал байхгүй. Logout confirmation ч харагдах кодод алга. | `src/screens/user/ProfileScreen.js` 795–808; серверийн auth route-ууд 297–415 | Session удирдлага, нууц үг солих, data deletion retention бодлогыг тусад нь нэм. |
| 3.3 | Medium | Дутуу | `verified`/OTP баталгаажсан төлөвийн серверийн шалгуур, user verification workflow олдсонгүй. Хэрэглэгчийн `status` нь suspended/restricted зэрэг төлөвтэй боловч verified гэсэн эрхийн эх үүсвэр биш. | `server/mongoApiServer.js`: register schema 356–369; `AuctionContext.js`: `ensureActiveUser` 2038–2041 | Бүртгэл, утас/имэйл баталгааг тус тусад нь загварчилж, оролцооны шалгуурт сервер дээр ашигла. |

### 4. Бараа оруулах, борлуулагч

| ID | Түвшин | Байдал | Асуудал | Нотолгоо | Зөвлөмж |
|---|---|---|---|---|---|
| 4.1 | High | Буруу | Form-ийн 4 алхмын validation клиент талд байна; server `/api/state` болон `/api/products` title, price, bid increment, start/end, reserve, buy-now-г domain дүрмээр баталгаажуулахгүй. | `src/screens/user/ListingEditorScreen.js`: `validateStep` 462–501, `handleSave` 556–623; `server/mongoApiServer.js`: products CRUD 539–575 | Server schema дээр бүх талбарын муж, хугацаа, reserve/start/buy-now харьцаа, төлөвийн transition шалга. |
| 4.2 | High | Дутуу | Зураг сонголт 5 зураг хүртэл, quality `.85`; камер, шахалт, upload service, MIME/файлын хэмжээний сервер шалгалт байхгүй. `file://` URI server/Mongo-д хадгалагдвал өөр төхөөрөмж уншиж чадахгүй. | `src/screens/user/ListingEditorScreen.js`: `pickImages` 513–539; server-д upload/multer/хадгалалтын код илрээгүй | Зургийг cloud/storage-д upload хийж URL хадгал; image decode, format, byte limit болон malware/content хяналт нэм. |
| 4.3 | High | Буруу | UI/context өөрийн дуудлагад оролцох, санал өгөхийг хориглодог ч server snapshot `bids`-ийн шинэ бичлэгийг хэрэглэгчийн `userId`-гаар л ялган хадгална. Үйлчлүүлэгчийн дүрэм серверт давтагдахгүй. | `AuctionContext.js`: `registerForAuction` 2261–2271, `placeBid` 2302–2312; `server/mongoApiServer.js` 151–183 | Self-bid, seller payment recipient, bidder ownership-ийг command endpoint бүрт сервер дээр дахин шалга. |
| 4.4 | Medium | Дутуу | Admin review UI, approve/reject болон аудитын үйлдэл байна; тайлагнах, хориглосон барааны шүүлт, татгалзсан шалтгааны стандарт, зураг moderation байхгүй. | `AuctionContext.js`: `REVIEW_PRODUCT` 988–1051, `reviewProduct` 2381–2384; report route/collection илрээгүй | Модерацийн шалтгаан, хэрэглэгчийн report, appeal/дахин илгээх audit-г серверийн эрхтэй endpoint-д оруул. |

### 5. Дуудлагын дүрэм

| ID | Түвшин | Байдал | Асуудал | Нотолгоо | Зөвлөмж |
|---|---|---|---|---|---|
| 5.1 | Critical | Буруу | Доод санал, status, self-bid, registration-ийг `validateBid` болон `placeBid` клиентэд шалгадаг; server-д bid command endpoint, transaction, row/version lock алга. | `src/utils/auctionRules.cjs` 1–10; `AuctionContext.js`: reducer `PLACE_BID` 856–948, `placeBid` 2296–2353; server route inventory 297–595 | Сервер дээр product row/document-ийн version compare эсвэл transaction ашигла. Client amount-д итгэхгүй; сервер `currentPrice + bidIncrement`-г дахин бод. |
| 5.2 | High | Байгаа | `reservePrice`-д хүрээгүй үед борлуулалтгүй болгох логик client lifecycle-д бий. Гэвч эцсийн шийдвэр, хэрэглэгчид хүрэх notice, refund бүгд client snapshot-д тулгуурлана. | `AuctionContext.js`: `applyAuctionLifecycle` 446–483 | Дүрмийг сервер дээр шилжүүлж, нөөц үнэд хүрээгүй ба саналгүй дуудлагыг тусдаа тестэл. |
| 5.3 | High | Дутуу | Auto-bid зөвхөн хэрэглэгчийн `maxAmount`-ийг хадгалж, bid өгөх үйлдэл огт хийдэггүй. Anti-sniping, нэг хэрэглэгч/дуудлагын саналын хязгаар алга. | `AuctionContext.js`: `SET_AUTO_BID` 1726–1749; ашиглалт хайхад зөвхөн `setAutoBid`/`getAutoBidForUser` олдсон | Auto-bid-ийг server-side bidding engine дотор transaction-той хэрэгжүүл эсвэл UI-аас энэ нэртэй боломжийг нууж болно. |
| 5.4 | High | Дутуу | Хугацааны дүрэм, автоматаар хугацаа сунгах, ижил үнийн саналын дараалал серверээр шийдэгдэхгүй. | `AuctionContext.js`: `getRankedBidCandidates` 89–100; `src/utils/format.js` 51–88 | Дүрмийг нийтлэх, server time ашиглах, edge-case тест нэм. |

### 6. Оролцох, санал, бодит цаг

| ID | Түвшин | Байдал | Асуудал | Нотолгоо | Зөвлөмж |
|---|---|---|---|---|---|
| 6.1 | High | Дутуу | WebSocket/server live room байхгүй; клиент бүх төлөвийг REST-ээр ачаалж, `/api/state` snapshot хадгална. Оролцогчийн room auth, reconnect, replay/snapshot, олон серверийн pub/sub хэрэгжээгүй. | `src/database/db.js` 194–215; `server/mongoApiServer.js` route-ууд; package dependencies-д socket/ws багц алга | Одоогийн REST snapshot-ийг initial source хэвээр барьж, authenticated WebSocket event stream-ийг server version/cursor-той нэм. |
| 6.2 | Critical | Дутуу | Санал бүрийн DB transaction, row lock, optimistic version, idempotency key алга. Хоёр клиент нэг хуучин `currentPrice` дээр санал илгээж, бүхэл төлөвийн save-ууд давхцаж болно. | `server/mongoApiServer.js`: `saveFullState` 192–200, `POST /api/state` 500–506; bid нь зөвхөн `AuctionContext`-ийн reducer | `placeBid`-ийг атомик server command болго; version conflict-ийг `BID_TOO_LOW`/`AUCTION_ENDED` зэрэг тогтвортой code-оор буцаа. |
| 6.3 | High | Буруу | Үлдсэн хугацаа болон start/end UI-д клиент `Date.now()` болон төхөөрөмжийн local timezone-оор бодогдоно; Улаанбаатар timezone-г formatter тогтоогоогүй. | `src/utils/format.js`: 9–33, 51–88; `AuctionContext.js`: lifecycle Date.now | Бүх огноог UTC timestamp хадгалж, дүрэмд серверийн цаг хэрэглэ; UI format-д `Asia/Ulaanbaatar`-г ил тод заа. |

### 7. Төлбөр, урьдчилгаа, ялалт

| ID | Түвшин | Байдал | Асуудал | Нотолгоо | Зөвлөмж |
|---|---|---|---|---|---|
| 7.1 | Critical | Буруу | BYL proxy checkout үүсгэхэд нэвтрэлт, үүсгэсэн payment-тай тулгалт, серверийн amount тооцоо байхгүй; caller amount/title/reference/success URL өгч чадна. Checkout шалгах GET ч proxy дээр auth шаарддаггүй. | `server/bylProxyServer.js`: 179–241; `src/services/bylPaymentService.js` 26–64 | Proxy-г API auth-тай холбож, paymentId-г серверийн pending record-оос ол; amount/redirect URL-г сервер өөрөө тогтоож, rate limit/idempotency хий. |
| 7.2 | Critical | Дутуу | BYL төлөв клиентээс асуугдаж, `complete` ирэхэд client `markPaymentPaid`/`completeWalletTopUp` дууддаг. Webhook signature, provider event ID, server-side идемпотент credit байхгүй. Клиент буруу payment status/amount snapshot хадгалах боломжтой. | `ProductDetailScreen.js`: `handlePaymentStatusCheck` 378–426; `WalletModal.js` 86–94; `AuctionContext.js`: `MARK_PAYMENT_PAID` 1357–1405, `COMPLETE_WALLET_TOPUP` 1120–1158 | Provider webhook эсвэл server-to-server confirmation-ийг сервер дээр баталгаажуул. Нэг provider event/payment-д зөвхөн нэг ledger transaction зөвшөөр. |
| 7.3 | Critical | Буруу | Хэтэвчний үлдэгдэл, top-up, bid deposit, төлбөр, seller credit нь client reducer дээр JavaScript `Number`-ээр өөрчлөгдөнө. DB transaction/immutable ledger authority алга; хэрэглэгч payment record-оо бүхэл төлөвөөр өөрчилж чадна. | `AuctionContext.js`: `REGISTER_FOR_AUCTION` 792–853, `PAY_WITH_WALLET` 1294–1355, `CONFIRM_PAYMENT` 1460–1554; `server/mongoApiServer.js` 142–200 | Санхүүгийн append-only ledger, бүхэл төгрөг/мөнгөний нэгж, transaction болон өдөр тутмын reconciliation хий. Client balance-д итгэхгүй. |
| 7.4 | Critical | Буруу | Winner сонголт server deadline дээр автоматаар баталгаажихгүй; дууссаны дараа админ `confirmWinner` хийхэд л 3 хоногийн төлбөр эхэлнэ. BYL checkout үүсгэхдээ `payment.amount`-ийг client илгээдэг. | `AuctionContext.js`: `applyAuctionLifecycle` 486–523, `CONFIRM_WINNER` 1209–1290; `ProductDetailScreen.js` 442–480 | Ялагч/төлбөрийн state machine серверийн authority болго; winner, invoice amount, deadline нэг transaction-аар үүсгэ. |
| 7.5 | High | Буруу | Нэг удаагийн reducer дахин дуудагдахад pending status guard нь давхар credit-ийг тухайн клиент дээр сааруулдаг ч хоёр клиент/сервер restart/давхар webhook-ийн DB түвшний unique payment guard алга. | `AuctionContext.js`: 1120–1158, 1294–1355, 1460–1554; Mongo schema зөвхөн generic `id` unique | `providerEventId`, `paymentId` unique constraint болон serializable эсвэл Mongo transaction ашигла. |

### 8. Хүргэлт ба харилцагчийн дэмжлэг

| ID | Түвшин | Байдал | Асуудал | Нотолгоо | Зөвлөмж |
|---|---|---|---|---|---|
| 8.1 | Medium | Дутуу | Хүргэлтийн сонголт/үнэ/тайлбар бараанд бий боловч tracking статус, худалдан авагч хүлээн авснаа батлах, маргаан/буцаалтын урсгал алга. | `ListingEditorScreen.js`: shipping fields 340–356, 1842–1905; төлөвүүдэд delivered/disputed байхгүй | Хүлээлцэх, маргаан, буцаалтын төлөв ба хугацааг санхүүгийн seller release-ээс өмнө тогтоо. |
| 8.2 | Medium | Буруу | Seller rating нэг удаа хадгалдаг бөгөөд зөвхөн sold/paid болсон winner-д UI/context зөвшөөрдөг; сервер талын eligibility шалгалт байхгүй. | `AuctionContext.js`: `rateSeller` 2653–2668, reducer `RATE_SELLER` 1802–1819; server `sellerRatings` бүхэл state | Үнэлгээг зөвхөн баталгаажсан transaction-оос зөвшөөрч, server uniqueness болон abuse control хий. |

### 9. Админ

| ID | Түвшин | Байдал | Асуудал | Нотолгоо | Зөвлөмж |
|---|---|---|---|---|---|
| 9.1 | High | Буруу | Админы UI үйлдэл context дахь `ensureAdmin`-аар хамгаалагдана; `/api/state` дээр үүнтэй адил domain permission/field validation байхгүй. Админ action snapshot-ийг server дээр audit actor-аар шалгадаггүй. | `AuctionContext.js`: `ensureAdmin` 2023–2031, `reviewProduct` 2381–2384; `server/mongoApiServer.js`: 500–506 | Админ үйлдлийг role-protected тусдаа endpoint болгож, серверийн actor/time/reason-той audit log үүсгэ. |
| 9.2 | Medium | Байгаа | Тусдаа админ route биш; `ProfileScreen`/`ProductDetailScreen` доторх role нөхцөлөөр review, хэрэглэгч түгжих, winner/payment батлах хэсэг гардаг. Аудитын жагсаалтыг устгах action байна. | `ProfileScreen.js`; `ProductDetailScreen.js`; `AuctionContext.js`: `CLEAR_AUDITS` 1668–1672 | Админ тусдаа навигаци/үүргийн эрхтэй болго; санхүүгийн audit устгахыг хориглож append-only хадгал. |
| 9.3 | Medium | Дутуу | Орлого, open auction, registration funnel зэрэг найдвартай server dashboard/report илрээгүй. | API-д `/api/admin/...` dashboard route байхгүй; DB нь mixed collection | Админ тайланг ledger-ээс тооцдог тусдаа read-only endpoint болго. |

### 10. Мэдэгдэл

| ID | Түвшин | Байдал | Асуудал | Нотолгоо | Зөвлөмж |
|---|---|---|---|---|---|
| 10.1 | Medium | Байгаа | Апп дотор мэдэгдэл, уншсан/уншаагүй болон delete үйлдэл байна. | `src/screens/user/NotificationsScreen.js`; `AuctionContext.js`: notification reducer cases 1633–1666 | In-app notification-ийн зөвшөөрөл/эзэмшлийг сервер endpoint дээр баталгаажуул. |
| 10.2 | Medium | Дутуу | APNs/FCM/Expo push token бүртгэл, push send, notification deduplication, schedule reminder алга. | `package.json` болон `src/services`, `server`-т push package/handler илрээгүй | Device token lifecycle, event outbox, dedupe key, delivery retry нэм. |

### 11. Дэлгэц, дизайн, Монгол хэл

| ID | Түвшин | Байдал | Асуудал | Нотолгоо | Зөвлөмж |
|---|---|---|---|---|---|
| 11.1 | Medium | Байгаа | Нүүр, дэлгэрэнгүй, миний бараа, оруулах, профайл, activity, watchlist, notifications, login/register route байна; нүүрэнд active/upcoming/ended tab, pull-to-refresh бий. | `App.js` navigator-ууд; `src/screens/user/MarketplaceScreen.js`; өмнөх `docs/SCREEN_AUDIT.md` | Аудитын route хүснэгтийг үндсэн кодын өөрчлөлт бүрт шинэчил. |
| 11.2 | High | Дутуу | Дуудлагын өрөө, OTP, нууц үг сэргээх, push deep link, guest `returnTo` route байхгүй. Guest үйлдлээс login руу орсон ч яг эхэлсэн үйлдэл үргэлжлэхгүй. | `App.js`: Guest stack 216–221; `src/utils/authPrompt.js` 1–18; route жагсаалтад room/OTP/reset байхгүй | Нэвтрэхийн өмнөх action-г route param/state-д аюулгүй хадгалж, auth амжилттай бол сэргээ. |
| 11.3 | Medium | Буруу | Зар оруулахад 4 алхмын form байгаа ч `handleSave`-д server draft хадгалалт, image reorder, unsaved-exit warning алга. Empty/error төлөвүүд дэлгэц бүрд ижил биш. | `ListingEditorScreen.js`: `currentStep` 366–370, `pickImages` 513–539, `handleSave` 556–623; `docs/SCREEN_AUDIT.md` | Draft API, back/exit confirmation, loading/error/empty/success шалгах матриц нэм. |
| 11.4 | Low | Буруу | Англи/Монгол текст component-д inline conditional хэлбэрээр холилдсон; сая нэмсэн `lint:i18n` нь Монгол literal-ийг dictionary биш JSX expression-ээс илрүүлэхгүй. Noto Sans файл/font loading алга. | `src/screens/user/ProfileScreen.js` 628–630; `src/screens/user/ListingEditorScreen.js` 462–500; `scripts/check-i18n.ts` 62–75; `src/theme/index.js` system font | Бүх хэрэглэгчийн текстийг locale dictionary-ээс ав; AST checker-ийг JSX expressions/attributes-д өргөтгө; Монгол кириллтэй font-ийг төхөөрөмж дээр шалга. |
| 11.5 | Medium | Дутуу | App-level ErrorBoundary, crash reporting, offline banner, network error code mapper нэг төвд байхгүй. `db.js` raw API `error`-ийг шууд `Error` болгон дамжуулдаг. | `src/database/db.js` 147–154; `App.js` root component tree | Error boundary, төвлөрсөн Монгол error map, retry төлөв нэм. |

### 12. Алдаа, тогтвортой байдал, гүйцэтгэл

| ID | Түвшин | Байдал | Асуудал | Нотолгоо | Зөвлөмж |
|---|---|---|---|---|---|
| 12.1 | High | Буруу | `/api/state` хүсэлт бүр бүх collection-ийг `find({})` хийж RAM-д татна; products/bids/users болон activity endpoint-д pagination/filter index байхгүй. | `server/mongoApiServer.js`: `loadCollection` 80–83, `GET /api/state` 428–453; schemas 42–75 | Нөөц багатай scoped API, cursor pagination, `(productId, amount/createdAt)`, `(ownerId,status)` индекс нэм. |
| 12.2 | Medium | Байгаа | API client 4 секунд timeout болон URL fallback ашигладаг. Гэхдээ бүх base URL бүтэлгүйтвэл алдаа хэрэглэгчид техникийн URL/endpoint-ийг үзүүлж болно. | `src/database/db.js`: `fetchWithTimeout` 70–75, `requestApi` 78–99, `apiFetch` 125–154 | Error code-ийг user copy-оос салгаж, логийн correlation ID ашигла; URL-г UI алдаанд бүү үзүүл. |
| 12.3 | High | Дутуу | Crash/error reporting, production logger/redaction, DB backup/restore, migration/rollback, health readiness (DB status мэдээлнэ ч readiness status-аа `ok` гэж буцаана) байхгүй. | `server/mongoApiServer.js`: `/api/health` 380–385, `.catch` startup 608+; `package.json`; CI/migration файл олдоогүй | Readiness probe, structured redacted logs, scheduled backup, restore drill, schema migration нэм. |
| 12.4 | Medium | Дутуу | Апп background/kill үед local state эхлээд reducer, дараа нь effect-ээр хадгалагдана; mutation ба state POST-ууд serialized queue/debounce/concurrency version-гүй. App kill/network fail үед хамгийн сүүлийн өөрчлөлт алдагдах эсвэл дараалал солигдоно. | `AuctionContext.js`: state save effect 2002–2005; `db.js`: `saveState` 207–212 | Optimistic local cache + server command acknowledgment/queue; foreground resume дээр authoritative sync хий. |

### 13. Тест, CI, баримт бичиг

| ID | Түвшин | Байдал | Асуудал | Нотолгоо | Зөвлөмж |
|---|---|---|---|---|---|
| 13.1 | High | Дутуу | Одоогоор таван unit test нь `auctionRules.cjs` pure helper-ийг л хамарна; Mongo API auth/authorization, money, reducer lifecycle, checkout, concurrency integration test алга. | `src/utils/auctionRules.test.cjs` 17–40; test файлын тоо нэг | Server service/endpoint дээр integration, payment idempotency, race test нэм. |
| 13.2 | Medium | Дутуу | `.github` workflow, CI pipeline, lint script, OpenAPI/Postman contract, DB migration/rollback баримт олдсонгүй. `typecheck` байгаа ч бүх project JS-г typecheck хийдэггүй. | `package.json`; repository file listing; `tsconfig.json` | CI-д typecheck/lint/unit/integration/security config шалгалт нэм; API contract-ийг version-той баримтжуул. |
| 13.3 | Medium | Буруу | README-д demo account-уудын нууц үг хэвлэгдсэн. `docs/auction-flow.md` одоогийн Mongo/REST/WS байхгүйг зөв тэмдэглэдэг боловч хэрэгжээгүй хязгааруудыг бодит demo эрхээс салгаж тодруулах шаардлагатай. | `README.md` 44–47; `docs/auction-flow.md` | Нийтийн README-гээс admin password хасаж, зөвхөн isolated local demo seed гэдгийг тодорхой болго. |

### 14. Хууль, нөхцөл, App Store

| ID | Түвшин | Байдал | Асуудал | Нотолгоо | Зөвлөмж |
|---|---|---|---|---|---|
| 14.1 | High | Дутуу | Бүртгэл устгах/data deletion урсгал байхгүй. Үйлчилгээний нөхцөл/нууцлалын холбоос Profile/Activity доторх мэдээллийн хэсэг рүү чиглэдэг; тусдаа нийтлэх URL/хувилбарын evidence алга. | `LoginScreen.js` 187–194; `RegisterScreen.js` 230–237; `authPrompt.js` 21–35; `ProfileScreen.js` legal section 405+ | Account deletion, data retention, privacy URL болон consent version хэрэгжүүл; App Store/Play review-д шаардлагаа шалгуул. |
| 14.2 | High | Баталгаагүй | Урьдчилгаа хураах, forfeiture, ялагч төлөхгүй үед дараагийн саналд шилжүүлэх нь бодитоор мөнгө авсан/буцаасан provider ledger биш клиентийн тооцоо. Монголын хуульд нийцсэн эсэхийг кодоос батлах боломжгүй. | `AuctionContext.js`: `settleRegistration`, `penalizeDefaulter`, `CONFIRM_WINNER`; хууль зүйн эх баримт репод байхгүй | Урьдчилгаа, худалдааны эрх зүй, татвар, маргаан ба тоглоом/мөрийтэй холбоотой ангиллыг Монголын мэргэжлийн хуульчаар шалгуул. |

## 4. Сценарийн тестийн үр дүн

Эдгээр нь кодын урсгалыг мөрдөж үнэлсэн дүн; integration environment дээр илгээсэн туршилтын хүсэлт биш.

| Сценари | Үр дүн | Нотолгоо ба шалтгаан |
|---|---|---|
| S1. Ижил үнийн 2 санал зэрэг | **Буруу** | Серверийн bid endpoint/transaction байхгүй; хоёр клиент хуучин snapshot хадгалж, хамгийн сүүлд save хийсэн snapshot давамгайлна (`mongoApiServer.js` 192–200, 500–506). |
| S2. Дуусах секундэд санал | **Баталгаагүй** | Клиент `endAt <= Date.now()` үед татгалзана (`auctionRules.cjs` 6); server timestamp/atomic дараалал байхгүй тул deadline race-ийг тогтоох боломжгүй. |
| S3. Токен дуусах үед санал | **Буруу** | Санал эхлээд local reducer-д орно, дараа нь бүх state хадгална. 401 үед refresh оролддог ч refresh бүтэлгүйтвэл local logout болно; сервер санал хүлээн авсны acknowledgment байхгүй (`AuctionContext.js` 2002–2005, `db.js` 125–154). |
| S4. Өөр хүний барааг засах | **Буруу** | `/api/products/:id` PUT нь bearer token л шалгаад `ownerId`/role шалгалтгүй update хийдэг (`mongoApiServer.js` 567–575). |
| S5. Энгийн хэрэглэгч admin endpoint дуудна | **Зөв (зөвхөн шууд route)** | `/api/reset`, `/api/users` route-д `requireAuth(['admin'])` бий (`mongoApiServer.js` 527–535, 579–595). Гэхдээ `/api/state` нь өөрийн payload-ын domain status/payment талбаруудыг серверийн role-д тулгуурлаж хянахгүй. |
| S6. Клиент үнэ серверийн үнээс өөр | **Буруу** | Server-side bid үнэ бодох API алга; `/api/state`-д хэрэглэгчийн өөрийн bid/payment/product record-ийг талбарын validator-гүй хадгална (`mongoApiServer.js` 142–200). |
| S7. Ялагч төлөхгүй, хугацаа дуусна | **Баталгаагүй** | 3 хоногийн expiry ба дараагийн bidder сонголт client lifecycle-д бий; server cron/transaction байхгүй (`AuctionContext.js` 525–620). |
| S8. Төлбөрийн webhook 2 удаа | **Буруу** | Webhook endpoint/signature/event ID байхгүй. Client reducer-д нэг төлөвт duplicate guard бий ч DB түвшний idempotency байхгүй (`AuctionContext.js` 1120–1158, 1357–1405). |
| S9. Сервер restart үед дуусах cron | **Буруу** | Сервер cron/job байхгүй; хугацааг ажиллаж байгаа клиент 30 секунд тутам бодно (`AuctionContext.js` 2007–2013). |
| S10. Апп kill/reopen | **Зөв (кодын урсгал)** | Bootstrap `/api/health`, seed check, `/api/state`, JWT restore хийж state hydrate хийнэ (`AuctionContext.js` 1936–1974). Сүлжээ тасарсан мөчийн хамгийн сүүлийн local action хадгалагдах эсэх runtime-аар шалгаагүй. |
| S11. Борлуулагч өөрийн бараанд санал өгөх | **Буруу** | UI/context хориглодог ч server snapshot-ийн bid item-д `userId` л шалгах ба product owner/self-bid relationship батлахгүй (`AuctionContext.js` 2302–2312; `mongoApiServer.js` 151–183). |
| S12. Оролцсон дуудлага цуцлагдах | **Буруу** | Admin `REMOVE_PRODUCT` бүртгэл/төлбөрийг устгаж, идэвхтэй deposit-ийг буцаадаггүй (`AuctionContext.js` 1054–1072). |
| S13. 20 MB зураг | **Буруу** | Upload endpoint/storage байхгүй; image picker local URI сонгодог. 20 MB limit нь JSON body-д тавигдсан, файлын төрөл/жин баталгаажуулах middleware биш (`ListingEditorScreen.js` 513–533; `mongoApiServer.js` 285). |
| S14. Нэг утсаар олон данс | **Буруу** | Сервер и-мэйлийг л давхардал шалгана; phone unique шалгалт/index алга (`mongoApiServer.js` 327–355; schema 42–46). |
| S15. Сервер UTC, клиент UTC+8 | **Буруу** | Epoch timer клиент clock хэрэглэж, formatter timezone заагаагүй; Ulaanbaatar offset баталгаагүй (`format.js` 9–33, 51–88). |
| S16. 100 зэрэг санал | **Буруу** | Server bid command, concurrency control, load test байхгүй; бүх төлөвийг бүрэн уншиж/хадгална. (`mongoApiServer.js` 80–83, 192–200). |

## 5. Хуудалдааны аппд байх ёстой боловч одоо алга зүйлс

- Сервер эрх бүхий bid/join/payment command болон Mongo transaction/идемпотент ledger.
- Серверийн цаг, lifecycle job, race-safe winner settlement, anti-sniping дүрэм.
- WebSocket өрөө, participant authorization, reconnect/snapshot sync.
- OTP/утас баталгаажуулалт, нууц үг сэргээх/солих, server-side session revoke.
- Бодит зураг upload/storage, хэмжээ/төрөл шалгах, хэрэглэгчийн report/moderation.
- Auto-bid execution (одоогоор тохиргоог хадгалдаг төдий), push notification.
- Хүргэлтийн tracking, хүлээн авалт, буцаалт/маргаан.
- Account deletion, өгөгдөл хадгалах хугацаа, албан ёсны privacy/terms URL.
- DB migration/backup/restore, OpenAPI, CI, API integration/concurrency тест.

## 6. Одоо байгаа буруу урсгалууд

1. **Bid хийх:** `placeBid` → клиент reducer → `/api/state` snapshot. Хэрэглэгчид санал амжилттай мэт түр харагдаж болох ч серверийн атомик хүлээн авалт байхгүй; хоёр хэрэглэгчийн санал дарж бичигдэж болно.
2. **Админ бараа устгах:** `REMOVE_PRODUCT` бүртгэл болон payment reference-ийг арилгадаг ч оролцогчийн wallet deposit буцаахгүй.
3. **Төлбөр:** клиент BYL төлөв шалгаж, өөрөө payment/top-up-ийг `paid/complete` болгодог; server webhook/immutable ledger байхгүй.
4. **Зочин→нэвтрэх:** Login/Register route нээгддэг ч action `returnTo` байхгүй; нэвтэрсний дараа анхны join/bid/listing үйлдэл сэргээгдэхгүй.
5. **Барааны зураг:** зураг төхөөрөмжийн `file://` URI-гаар хадгалагдаж болох тул өөр төхөөрөмж/серверт зураг хүрэх баталгаа алга.
6. **Auto-bid:** хэрэглэгч дээд үнийг тохируулж чаддаг мэт боловч энэ дээд хязгаарт үндэслэн систем санал өгөхгүй.
7. **Legal link:** login/register дээрх terms/privacy товч хоёулаа `Activity` мэдээллийн хэсэг рүү чиглэдэг; privacy баримтын тусдаа route/URL батлагдаагүй.

## 7. Эрэмбэлсэн засварын төлөвлөгөө

Хугацаа нь нэг туршлагатай хөгжүүлэгчийн ойролцоо ажлын өдрийн тооцоо; бодит API/хууль/провайдерын хариу хүлээх хугацааг оруулаагүй.

| Фаз | Ажил | Тооцоо | Хамаарал |
|---|---|---:|---|
| 1 — яаралтай | Нийтэд ил demo admin эрхийг хаах; production-д JWT secret шаардах; CORS/HTTPS тохиргоо; бүх snapshot-аар payment, balance, bid, product status өөрчлөхийг хааж серверийн validation/authorization нэмэх; cross-user product PUT-ийг өмчлөлөөр хамгаалах; цуцлах үеийн deposit refund | 4–7 өдөр | Одоогийн API contract хадгалах эсэх; жинхэнэ demo ба production env-г ялгах |
| 2 — гол дуудлага/санхүү | Бүтээгдэхүүний domain schema; join/bid/winner/payment/top-up command endpoint; атомик transaction/идемпотент ledger; server clock/job; reserve/tie/deadline/default дүрэм; BYL webhook эсвэл server verification | 8–14 өдөр | Урьдчилгаа, reserve price, төлбөрийн webhook боломж, MySQL уу MongoDB юу гэдгийг шийдэх |
| 3 — бүрэн хэрэглэгчийн урсгал | OTP/нууц үг сэргээх; session rotation/revoke; returnTo/deep link; зураг хадгалалт; push; live room/reconnect; хүргэлт/маргаан/account delete | 10–18 өдөр | SMS, push, storage үйлчилгээ болон хууль/дүрэм батлагдсан байх |
| 4 — баталгаажуулалт ба UX | API contract/OpenAPI, test/CI, race/load/integration/e2e; Монгол текст/i18n; timezone; responsive/device QA; monitoring/backup/restore drill | 6–10 өдөр | Фаз 1–3 API болон бүтээгдэхүүний шийдвэр тогтсон байх |

**MongoDB→MySQL шилжүүлэх бол** тусдаа schema design, data migration, rollback ба consistency шалгалт шаардана; дээрх тооцоонд оруулаагүй. Дипломын demo-г MySQL шаардлагагүйгээр үргэлжлүүлэх бол MongoDB-гээ албан ёсны архитектур болгон баримтжуулж болно.

## 8. Баталгаагүй зүйлс ба асуух зүйл

Статик эх кодоос дараахыг батлах боломжгүй: `.env`-ийн утгууд production-д тохирсон эсэх (утгыг тайланд гаргаагүй), BYL account/webhook-ийн бодит тохиргоо, бодит MongoDB-д өгөгдөл/индекс байгаа эсэх, iPhone/Android дээр navigation/layout, олон хэрэглэгчийн бодит race, App Store/Play Store хууль ба billing шаардлага. Репод CI, migration, backup config олдоогүй; гаднын cloud deployment байгаа эсэх нотолгоо алга. Иймээс 16 сценарийн хүснэгтэд зөвхөн кодоор баталж болох урсгалыг үнэлсэн.

Шийдвэр гаргах дөрвөн асуулт:

1. Дуудлагад оролцох барьцаа заавал авах уу; ямар хувь/хэмжээгээр, цуцлагдсан үед хэнд буцаах вэ?
2. Нөөц үнэ хэрэгтэй юу; ижил дүнтэй саналын үед эхэлж серверт ирсэн нь ялах дүрэм зөв үү?
3. BYL цорын ганц төлбөрийн үйлчилгээ байх уу; provider webhook эсвэл server-to-server баталгаажуулалт ашиглах боломж бий юу?
4. Дипломын эцсийн шаардлага MongoDB-г зөвшөөрөх үү, эсвэл MySQL руу бодит өгөгдөл шилжүүлэх зайлшгүй юу; данс устгах/хадгалалтын шаардлагыг сургууль эсвэл байгууллагаас өгсөн үү?
