# Auction.mn — Фаз 1-ийн аюулгүй байдал, мөнгөний засвар

## Хамрах хүрээ

Фаз 1-д хамаарах аудитын ID: **1.3, 2.2, 2.5, 2.6, 2.8, 4.1, 4.3, 5.1, 7.1, 7.2, 7.3, 13.3, S12**. MongoDB болон бүхэл төлөвийн snapshot API хэвээр. MySQL, WebSocket, дизайн болон шинэ бүтээгдэхүүний боломж нэмээгүй.

## Засварын төлөв

| Аудитын ID | Төлөв | Хийсэн өөрчлөлт ба үлдсэн хязгаар |
|---|---|---|
| 2.2 | **Хэсэгчлэн** | JWT-ийн тогтмол default түлхүүрийг арилгав. Production-д хоёр түлхүүр хоёулаа 32-оос доошгүй тэмдэгттэй байхгүй бол сервер тодорхой тохиргооны алдаагаар зогсоно. Development-д түлхүүр өгөөгүй бол зөвхөн тухайн процессын түр түлхүүр үүсгэнэ. Seed зөвхөн `NODE_ENV=development`, `SEED_DEMO=true`, локал нууц үг өгсөн үед ажиллана. Өмнө гарсан түлхүүрийг хүчингүй болгох болон Git-ийн хуучин түүх цэвэрлэх ажлыг хэрэглэгч өөрөө хийнэ. |
| 2.5 | **Бүрэн** | `GET/PUT /api/products/:id`, `POST /api/products` дээр эзэмшигч/admin шалгана. Өөрийн биш барааны GET/PUT нь `403 PRODUCT_FORBIDDEN`. PUT-д `ownerId`, `status`, `winnerId`, `currentPrice` талбарыг хэрэглэгч өөрчлөхгүй. POST нь эхлэх үнэ, алхам, огноо, нөөц үнийг серверт шалгана. |
| 2.6 | **Хэсэгчлэн** | `validateStateWrite` хуучин DB төлөвтэй харьцуулж эрх, payment/wallet талбар, үнэлгээний давхардал, immutable bid/ledger, шинэ санал зэргийг шалгана. Санхүүгийн бүртгэл болон үлдэгдлийн үнэн эх snapshot хэвээр; бүрэн command API/ledger энэ фазад хийгдээгүй. |
| 2.8 | **Хэсэгчлэн** | Express дээр Helmet, `CORS_ORIGINS` allowlist, зөвшөөрөгдсөн origin-д л credentials, JSON-ийн `1mb` default limit нэмэв. Төлбөрийн proxy-д мөн origin allowlist ба `1 MiB` body limit байна. HTTPS/TLS байршуулалтын тохиргоо репод байхгүй тул TLS энэ засварт ороогүй. |
| 4.1 | **Бүрэн (заасан талбарын хүрээнд)** | Шууд бараа үүсгэх endpoint-ийн серверийн validation нэмэв. Snapshot-оор шинээр орж буй хэрэглэгчийн барааг зөвхөн `pending` төлөвөөр, эхлэх үнэтэй нь тэнцүү `currentPrice`-тайгаар үүсгэнэ; эзэмшигчийг токеноос авна. |
| 4.3 | **Бүрэн (саналын self-bid шалгалтад)** | Шинэ санал дээр сервер барааны эзэмшигчийг санал өгөгчтэй тулгаж хориглоно. Саналын бүртгэлийг тухайн хүсэлтэд шинээр хуурамчаар үүсгэхээс сэргийлж өмнө нь DB-д байсан идэвхтэй оролцоог шаардана. Оролцооны барьцаа бодитоор суутгах урсгал одоогийн snapshot хязгаарт үлдсэн. |
| 5.1 | **Хэсэгчлэн** | Шинэ bid-д сервер `approved/LIVE` төлөв, хугацаа, идэвхтэй данс, өмнө нь бүртгүүлсэн эсэх, self-bid болон `currentPrice + bidIncrement`-ийг шалгана. `currentPrice` зөвхөн шинэ хүчинтэй bid-ийн хамгийн өндөр дүнгээр өөрчлөгдөнө. Хоёр зэрэг хүсэлтийн атомик дараалал/transaction байхгүй. |
| 7.1 | **Бүрэн (checkout үүсгэх эрх ба дүнгийн эх үүсвэр)** | BYL checkout-ийн proxy хүсэлт Bearer token дамжуулна. API нь эзэмшлийг шалгаж, amount/title/email-ийг клиентээс авахгүй, DB дэх төлбөр/бараанаас гаргана. Төлбөр тухайн бүтээгдэхүүний winner, seller, `paymentId`-тай таарахгүй бол `PAYMENT_NOT_LINKED`. |
| 7.2 | **Хэсэгчлэн** | BYL-ийн баримтжуулсан checkout retrieval endpoint-ийг сервер ашиглан status шалгаж, `client_reference_id` ба нийт дүнг DB бичлэгтэй тулгана. Зөвхөн таарсан `complete` төлөвт сервер payment-ийг `paid` болгоно; wallet top-up-ийг нэг хэрэглэгчийн баримт дээр давхар кредитлэхгүйгээр нэмнэ. Webhook, гарын үсэг, төлбөрийн ерөнхий append-only ledger хийгдээгүй. BYL-ийн GET checkout status endpoint албан ёсны баримтад бий: [BYL Checkout API](https://byl.mn/docs/api/checkouts). |
| 7.3 | **Хэсэгчлэн** | Хэрэглэгч snapshot-аар өөрийн `walletBalance`-ийг сольж чадахгүй. BYL top-up баталгаажихад сервер үлдэгдэлд атомик нэмэх ба `byl-topup:<id>` ключээр нэг удаагийн кредит хийнэ. Бусад хэтэвч/барьцааны гүйлгээ бүхэл snapshot дотор хэвээр; Mongo transaction болон серверийн санхүүгийн ledger байхгүй. |
| 1.3, S12 | **Хэсэгчлэн** | Админ бараа хасах reducer оролцогчдын бүртгэлийг арилгахын оронд `refunded` болгоно; бүртгэл бүрт тогтмол `refundId`, кредит гүйлгээ, хэтэвчний буцаалт үүсгэнэ. Давтан reducer ажиллуулахад ижил бүртгэл дахин кредитлэхгүй. Энэ нь клиентээр тооцогдсон snapshot бөгөөд серверийн нэг transaction биш. |
| 13.3 | **Хэсэгчлэн** | README болон `src/data/seed.js` доторх demo нууц үгсийг арилгав. Demo хэрэглэгчийн нууц үгийг зөвхөн development `.env`-ээс авна; production seed хаалттай. `.gitignore`-д `.env*`, `.secrets/`, `*.pem`, `*.key` орсон. Git түүхийг энэ workspace-д шалгаж/цэвэрлэж чадаагүй. |

## Өөрчилсөн файлууд

- `server/mongoApiServer.js` — түлхүүр шалгалт, Helmet/CORS/body limit, snapshot validator, барааны эрх, BYL checkout/status, серверийн top-up кредит.
- `server/bylProxyServer.js` — Bearer token-ийг үндсэн API руу дамжуулах, CORS болон body limit.
- `server/phase1Security.cjs` — бараа, snapshot, bid, төлбөрийн холбоосын цэвэр validator.
- `server/phase1Security.test.cjs` — нэрлэсэн хамгаалалтын unit test.
- `src/utils/depositRefunds.cjs` — буцаалтын давхардахаас хамгаалсан туслах функц.
- `src/context/AuctionContext.js` — бараа хасахад барьцаа буцаах, demo seed хаалттай үед хоосон DB ачаалах.
- `src/components/WalletModal.js` — top-up хүсэхээс өмнө pending бичлэгийг API-д хадгалах.
- `src/database/db.js`, `src/services/bylPaymentService.js` — нэвтрэлтийг шинэчлэх, Bearer token-оор BYL proxy дуудах.
- `src/data/seed.js`, `README.md`, `.env.example`, `.gitignore` — demo нууц үг болон локал тохиргоо.
- `package.json`, `package-lock.json` — Helmet нэмэх, Express/Mongoose/CORS-ийг серверийн runtime dependency болгох, фазын тестийн script.

## API-ийн өөрчлөлт, алдааны код

Одоогийн замуудын нэрийг хадгалсан. `POST /api/payments/byl/checkouts` одоо зөвхөн `paymentId` шаарддаг бөгөөд Bearer token заавал. Клиентээс илгээсэн `amount`, `productTitle`, email болон redirect URL-г ашиглахгүй. `GET /api/payments/byl/checkouts/:checkoutId` мөн Bearer token шаарддаг.

Шинэ/тодорхой error code-ууд: `INVALID_STATE`, `STATE_WRITE_FORBIDDEN`, `PROTECTED_PRODUCT_FIELD`, `PROTECTED_PAYMENT_FIELD`, `PROTECTED_WALLET_FIELD`, `PAYMENT_CREATION_FORBIDDEN`, `IMMUTABLE_BID`, `IMMUTABLE_WALLET_TRANSACTION`, `BID_TOO_LOW`, `SELF_BID`, `NOT_JOINED`, `AUCTION_ENDED`, `INVALID_AMOUNT`, `DUPLICATE_SELLER_RATING`, `PRODUCT_FORBIDDEN`, `PRODUCT_NOT_FOUND`, `INVALID_START_PRICE`, `INVALID_BID_INCREMENT`, `INVALID_AUCTION_DATES`, `START_AT_MUST_BE_FUTURE`, `INVALID_RESERVE_PRICE`, `PAYMENT_NOT_FOUND`, `PAYMENT_FORBIDDEN`, `PAYMENT_NOT_PAYABLE`, `PAYMENT_EXPIRED`, `PAYMENT_NOT_LINKED`, `BYL_CHECKOUT_MISMATCH`, `BYL_NOT_CONFIGURED`, `DEMO_SEED_DISABLED`, `DEMO_SEED_PASSWORD_REQUIRED`, `BODY_TOO_LARGE`, `CORS_ORIGIN_DENIED`.

`JSON_BODY_LIMIT`-ийн default утга **1 MiB**. Утсыг шууд Expo Go-оор нээхэд CORS хамаарахгүй; Expo web ашиглавал `.env` дотор `CORS_ORIGINS`-д яг ашиглаж буй localhost origin-оо нэмнэ.

## Тест ба шалгалтын үр дүн

- `npm run test:phase1` — **7/7 амжилттай**: snapshot хориглосон талбар, хүчинтэй санал ба үнэ, худалдагчийн өөрийн барааны өөрчлөлт, доод үнэ/оролцоо/self-bid/эзэмшигчийн тулгалт, барааны validation, хуурамч payment хориг, BYL payment холбоос, буцаалтын давхар кредит.
- `npm run test:rules` — **5/5 амжилттай**.
- `npm run typecheck` — амжилттай.
- Сервер файлуудад `node --check` — амжилттай.
- Production орчинд JWT түлхүүргүй сервер эхлүүлэх шалгалт — хүлээгдсэн тохиргооны алдаагаар зогссон.
- BYL бодит merchant, MongoDB-ийн бодит төлөв, олон хэрэглэгчийн зэрэг хүсэлт дээр интеграцийн туршилт хийгээгүй.

## Фаз 1-ээс үлдсэн өндөр эрсдэл

1. **Хамгийн чухал үлдэгдэл — snapshot нь санхүүгийн үнэн эх хэвээр.** MongoDB transaction эсвэл version lock байхгүй. Ижил хуучин төлөвөөс ирсэн хоёр санал хоёулаа validator-оор нэвтэрч, сүүлд хадгалсан snapshot түрүүлэх боломж үлдэнэ.
2. Өөрийн `auctionRegistration` болон wallet transaction-ийг клиент snapshot-аар үүсгэх/шинэчлэх боломж үлдсэн. Барьцааг хэрэглэгчийн үлдэгдлээс серверийн баталгаатай command transaction-аар суутгах фаз 2-ын ажил хэвээр.
3. BYL-ийн webhook event signature/idempotency handler хийгдээгүй; одоогийн баталгаажуулалт серверээс BYL GET status polling хийдэг.
4. Refund нь клиент reducer-ээс эхэлж snapshot-оор хадгалагдана. Сервер унтарсан/хадгалалт амжилтгүй үед refund ledger бүрэн атомик гэдгийг батлахгүй.
5. CORS allowlist зөвхөн ENV-д заасан origin-уудыг зөвшөөрнө. TLS/HTTPS-ийг байршуулалтын reverse proxy дээр тохируулна.
6. Өмнөх `.env` түлхүүр солих, Git түүхээс хуучин demo password/secret цэвэрлэх ажлыг хийсэн эсэх баталгаагүй.

## Одоогийн клиент урсгалд үзүүлэх нөлөө

`/api/state` дээрх шинэ хориг нь зориуд клиентээс ирсэн санхүүгийн шийдвэрийг хадгалахгүй. Иймээс `registerForAuction`-ийн клиент талын барьцаа суутгал, `buyNow`-ийн клиент талын winner/status өөрчлөлт, `payWithWallet`-ийн клиент талын `paid` шилжилтийг серверийн command болгон шилжүүлэх хүртэл эдгээр үйлдэл хадгалалтаас татгалзаж болно. Одоогийн save effect алдааг зөвхөн Terminal log-д бичдэг (`src/context/AuctionContext.js`), UI дээр амжилт мэт үлдэх эрсдэлтэй. Энэ нь хуучин API замыг хэвээр үлдээсэн ч уг бизнесийн урсгалуудыг бүрэн дэмжсэн гэсэн үг биш; Фаз 2-т серверийн join/buy-now/wallet төлбөрийн command endpoint хэрэгтэй.

## Хэрэглэгчийн хийх зүйл

1. Локал `.env`-д тус бүр 32+ тэмдэгттэй, өөр өөр `JWT_SECRET`, `JWT_REFRESH_SECRET` үүсгэнэ. Жишээ нь Terminal-д `openssl rand -hex 32`-ийг хоёр удаа ажиллуул; утгуудыг чат/Git-д бүү хуваалц.
2. Demo seed ашиглах бол зөвхөн локал `.env`-д `NODE_ENV=development`, `SEED_DEMO=true`, урт `SEED_DEMO_PASSWORD` тохируул. Демо password-ийг бусад орчинд дахин бүү хэрэглэ.
3. `.env`-ийн `CORS_ORIGINS`-д ашиглах Expo web origin-уудыг нэм. `JSON_BODY_LIMIT=1mb` default-ийг зөвхөн хэрэгцээтэй бол өөрчил.
4. Хуучин demo нууц үг/түлхүүр Git түүхэнд орсон бол шинэ утгаар солихын зэрэгцээ Git history-г цэвэрлэж, remote-д шинэчилж push хий. Энэ орчны Git history-г шалгах боломжгүй байсан.
5. BYL project ID/token-оо merchant dashboard-оос шалгаж, бодит төлбөрийг эхлээд test merchant/бага дүнгээр турш. Нууц token-ийг чатанд бүү оруул.
