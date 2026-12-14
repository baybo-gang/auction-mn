# Одоогийн UI ба навигацийн зураглал

Шинэчлэлийн өмнөх бодит байдлыг `App.js`, одоогийн дэлгэцүүд, `src/constants/theme.js`-ээс шалгав. Энэ файл нь одоогийн төлөвийн бүртгэл; төлөвлөсөн route-уудыг хэрэгжсэн гэж тооцоогүй.

## Навигацийн бүтэц

| Navigator / route | Компонент | Одоогийн харагдах бүтэц |
| --- | --- | --- |
| Root `MainTabs` → `HomeTab` | `MarketplaceScreen` (`src/screens/user/MarketplaceScreen.js`) | `AppShell`; идэвхтэй/удахгүй/дууссан барааны шүүлтүүр, барааны жагсаалт |
| Root `MainTabs` → `ParticipationTab` | `MyListingsScreen` (`src/screens/user/MyListingsScreen.js`) | Худалдагчийн бараа, хадгалсан, үнийн саналын view-үүд нэг дэлгэцэд холилдсон |
| Root `MainTabs` → `ProfileTab` | `ProfileScreen` (`src/screens/user/ProfileScreen.js`) | Профайл, хэтэвч, тохиргоо, хууль/заавар болон бусад хэсэг; олон хэсэг нэг компонентод inline |
| Home/Participation/Profile nested stacks | `ProductDetailScreen` (`src/screens/user/ProductDetailScreen.js`) | Дуудлагын барааны дэлгэрэнгүй; `AuctionRoom`/`AuctionResult` мөн энэ компонентыг ашигладаг |
| Home/Participation/Profile nested stacks | `NotificationsScreen` (`src/screens/user/NotificationsScreen.js`) | Мэдэгдлийн жагсаалт ба үйлдлийн modal |
| Root `ListingEditor` modal | `ListingEditorScreen` (`src/screens/user/ListingEditorScreen.js`) | Бараа үүсгэх/засах урт form |
| Root `Login`, `Register` | `LoginScreen`, `RegisterScreen` (`src/screens/auth/`) | Дээд brand panel ба доод scroll form |
| Profile stack | `ActivityScreen` (`src/screens/user/ActivityScreen.js`) | Санал, ялалт, борлуулалт, мэдээлэл/FAQ нэг дэлгэцэд |
| Profile stack | `WatchlistScreen` (`src/screens/user/WatchlistScreen.js`) | Хадгалсан барааны жагсаалт |
| Profile stack / listing management | `MyListingsScreen` | Борлуулагчийн барааны удирдлага; одоогоор оролцооны tab-д мөн орсон |

Root navigation нь Home, Participation, `CreateTab`, Profile гэсэн tab-уудтай. `ListingEditor` нь root modal. `ProfileEdit`, `Wallet`, `Settings`, `Legal`, `Guide`, `Standards` route-ууд `ProfileScreen`-ийг `initialSection`-оор дахин ашигладаг. Deep link-д room/result нэрс байгаа ч тусгай өрөө/үр дүнгийн screen байхгүй. Root болон route-ийн дэлгэрэнгүйг [NAVIGATION_MAP.md](./NAVIGATION_MAP.md)-д хадгална.

## UI ба дизайны одоогийн байдал

- Shared spacing, typography, color, radius, button/input хэмжээнүүд `src/constants/theme.js`-д байна; `AppShell` max-width ба safe-area/keyboard layout хэрэглэдэг.
- `BrandLogo` mark-ийг хайрцагтай үзүүлж, хоёр дахь “Онлайн худалдаа” мөртэй.
- Bottom tab нь идэвхтэй pill highlight ашигладаг; root/non-root route-оос хамаарч үргэлж нуугдахгүй.
- `AppShell` ихэнх screen-д logo, хэтэвч, мэдэгдлийн ижил header харуулдаг; дэд route-ийн буцах товчийг дэлгэц өөрөө баруун талд байрлуулсан тохиолдол бий.
- Profile-ийн дэд хэсгүүд нэг screen-д inline солигддог; settings, wallet зэрэгт давхар card/гарчиг харагдах боломжтой.
- List дэлгэцүүдийн зарим нь refresh хэрэгжүүлсэн ч жагсаалт бүрт нэгдсэн бодлого байхгүй.
- Language switch нь тусдаа компонент; бүх дэлгэцэд текстэн control эсэхийг шинэчлэлээр баталгаажуулна.

## Одоогоор хэрэгжээгүй, эсвэл нэг утгатай бус шаардлага

- Buyer-only оролцоо гэсэн тусдаа 3-tab дэлгэц алга; seller listings одоогийн Participation view-д холилдсон.
- Тохиргоо, wallet, trust score, legal terms/privacy тус бүрийн зориулалтын дэлгэц алга.
- Email verification, recovery, security/device management дэлгэцүүд алга.
- Trust score-ийн одоогийн FAQ текст байгаа ч шинэ UI заавар дүрэм зохиохгүй, score дэлгэцэд “Дүрэм удахгүй нэмэгдэнэ” гэж харуулахыг шаардаж байна; хуучин дүрмийн текстийг баталгаатай гэж дахин ашиглахгүй.
- Screenshot багцын 6 эх зураг энэ workspace-д илрээгүй тул docs/screens руу зураг хуулбарлан зохиомлоор нэмээгүй.
