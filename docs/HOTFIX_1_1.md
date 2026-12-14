# Hotfix 1.1 — урсгал сэргээх

## Эвдрэл

Засварын өмнөх integration тестээр нэвтэрсэн хэрэглэгчийн `GET /api/state` хариуг өөрчлөлтгүй `POST /api/state` хийхэд `403 PROTECTED_WALLET_FIELD` гарсан. GET хариунд нууц үг зориуд байхгүй боловч validator хадгалсан password hash болон орж ирсэн `undefined`-ийг өөрчлөлт гэж үзэж байв. Үр дүнг [HOTFIX_1_1_INITIAL_TEST.txt](./HOTFIX_1_1_INITIAL_TEST.txt)-д хадгалсан.

## Хийсэн засвар

- Клиентийн өөрчилж болохгүй wallet, payment, checkout, product, user талбаруудыг DB-ийн утгаар дарж, оролдлогыг `PROTECTED_FIELD_IGNORED` нэрээр логлоно. Password болон checkout утгыг логт `[redacted]` болгоно. State хадгалсны дараа сервер шинэ state буцаана.
- `/api/auctions/:productId/join`, `/api/payments/:id/pay-with-wallet`, `/api/admin/products/:id/cancel` командуудыг transaction болон давхар дуудалтын хамгаалалттай нэмэв. Барьцаа бүтээгдэхүүний үнэ ба хэрэглэгчийн төлөгдөөгүй тооноос серверт бодогдоно.
- BYL top-up кредитийг transaction-д хийж, давхар шалгалтад нэг удаа кредитлэнэ. Клиент join болон wallet payment хийхдээ үлдэгдэл хасах/registration үүсгэхгүй; командын дараа state refresh хийнэ. Top-up, BYL payment, буцаалтын дараа мөн refresh хийнэ.
- State хадгалалт алдахад Terminal log болон “Өөрчлөлт хадгалагдсангүй. Дахин оролдоно уу.” гэсэн retry сонголт харуулна.
- Оролцогчтой бараанд owner зөвхөн `title`, `description`, `images` засна. PUT-ийн өөрчлөгдөөгүй бүтэн объект зөвшөөрөгдөнө.
- Seed-ийн client талын password утгуудыг хасав. Production JWT placeholder-ийг хориглож, README болон `.env.example`-ийг replica set шаардлагатай гэж шинэчлэв.

## Урсгалын төлөв

| Урсгал | Төлөв |
| --- | --- |
| Оролцох (join) | Replica set дээр ажиллана. Үлдэгдэл хүрэхгүй үед `INSUFFICIENT_BALANCE`; амжилттай бол сервер барьцаа хасаж registration ба transaction үүсгэнэ. Давтан хүсэлт нэмэлт хасалт хийхгүй. Одоогийн аппын `approved` төлөвийг LIVE дуудлага гэж үзэв. |
| Wallet-аар төлөх | Өөрийн `awaiting` payment, хугацаа болон үлдэгдлийг шалгана. Payment paid болох ба wallet debit нэг transaction-д; давталтад дахин хасахгүй. |
| Top-up | BYL-ийн серверээс шалгасан checkout reference ба amount-ийг тулгана. Давтан `complete` шалгалт нэг л кредитлэнэ. BYL-г интеграцийн тестэд mock серверээр шалгасан. |
| Буцаалт | Admin cancel command бүтээгдэхүүнийг `cancelled` болгож, буцаалтын бүртгэл болон кредитийг нэг transaction-д үүсгэнэ. Давтан дуудалтад дахин кредитлэхгүй. Audit хадгалагдана. |
| Хадгалалт | Өөрчлөлтгүй GET→POST round-trip `200`; хуучирсан wallet snapshot `200` бөгөөд DB-ийн үлдэгдэл хэвээр, хариунд буцна. Алдаанд retry сонголттой. |

## API-ийн өөрчлөлт

- Шинэ командууд: `POST /api/auctions/:productId/join`, `POST /api/payments/:id/pay-with-wallet`, `POST /api/admin/products/:id/cancel`.
- Командын хариунд шинэчлэгдсэн user ба registration/payment эсвэл refund мэдээлэл орно. Клиент одоогоор командын дараа `/api/state` refresh хийж state-ээ нийцүүлнэ.
- State snapshot-аас шинээр registration болон wallet transaction үүсгэхийг хориглоно. `REGISTRATION_CREATION_FORBIDDEN`, `WALLET_TRANSACTION_CREATION_FORBIDDEN` буцаана; join зөвхөн command-оор хийгдэнэ.
- Transaction дэмждэггүй MongoDB дээр мөнгөний команд `503 TRANSACTIONS_REQUIRED` буцаана. Бусад бизнесийн алдаанд `INSUFFICIENT_BALANCE`, `AUCTION_NOT_LIVE`, `AUCTION_ENDED`, `PAYMENT_NOT_PAYABLE`, `PAYMENT_EXPIRED`, `PRODUCT_HAS_PARTICIPANTS` зэрэг тодорхой code ашиглана.

## Өөрчилсөн файлууд

- `server/mongoApiServer.js`
- `server/phase1Security.cjs`
- `server/hotfix11.integration.test.cjs`
- `scripts/run-hotfix11-tests.cjs`
- `package.json`
- `src/context/AuctionContext.js`
- `src/database/db.js`
- `src/components/WalletModal.js`
- `src/screens/user/ProductDetailScreen.js`
- `src/data/seed.js`
- `README.md`
- `.env.example`
- `docs/HOTFIX_1_1_INITIAL_TEST.txt`
- `docs/HOTFIX_1_1_TEST_RESULTS.txt`

`git diff --stat` ажиллуулах боломжгүй: энэ ажлын фолдерт `.git` repository байхгүй. Иймээс repository diff-ийн мөрийн статистик гаргах боломжгүй.

## Тестийн үр дүн

- `npm run test:hotfix11`: **9 тест амжилттай** — round-trip, stale wallet snapshot, join insufficient/success/idempotent, оролцогчтой барааны засвар, wallet payment давхар дуудалт, admin cancel давхар refund, BYL top-up давхар шалгалт, seed hash, production JWT placeholder.
- `npm run test:phase1`: **7 тест амжилттай**.
- `npm run test:rules`: **5 тест амжилттай**.
- `npm run typecheck`: амжилттай.
- Hotfix integration тест MongoDB replica set шаарддаг. Тестийн runner `mongod` ашиглан тусгаарлагдсан түр replica set асааж, тестийн дараа устгана.

## Үлдсэн эрсдэл ба Фаз 2

- Өмнөх аудитын client snapshot архитектур хэвээр. Бид join, wallet payment, top-up, cancel/refund-ийг серверийн команд болгосон ч бүрэн append-only мөнгөний ledger болон бүх санхүүгийн урсгалын нэг үнэн эх хийгдээгүй. Wallet withdrawal одоогийн hotfix-д команд болоогүй.
- Bid хадгалалт одоо ч client snapshot/API save-ээр дамжина. WebSocket/live room, server clock, өндөр зэрэгцээ bidding-ийн атомик шинэчлэл Фаз 2.
- Танай локал MongoDB standalone бол шинэ мөнгөний команд ажиллахгүй; `503 TRANSACTIONS_REQUIRED` гарна. `.env`-ийг `?replicaSet=rs0` URI-тай болгож, локал mongod-д `replSetName: rs0` тохируулан нэг удаа `rs.initiate()` хийх шаардлагатай. Өгөгдлийн сангийн `dbPath`-ийг бүү соль.
- Хэрэглэгч ялагч болсны дараа төлбөрөө төлөөгүй тохиолдлын барьцааны шийтгэл/буцаалтын бодлого TODO хэвээр; цуцалсан барааны барьцааг бүрэн буцаана.
- Локал `.env`-д хоёр JWT түлхүүрийг өөр, санамсаргүй, 32+ тэмдэгт утгаар солино. BYL `BYL_PROJECT_ID`, `BYL_TOKEN` тохируулна. Нууц утга өмнө нь commit-д орсон бол git history-г цэвэрлэж, түлхүүрүүдийг хүчингүй болгож шинээр үүсгэнэ.
