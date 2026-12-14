# UI screenshot review

Хүсэлтэд зургаан дэлгэцийн асуудлыг дурдсан. Одоогийн workspace-д шалгах боломжтой хэрэглэгчийн PNG-үүд нь `/Users/baybo/Downloads/IMG_0343.PNG`, `IMG_0344.PNG`, `IMG_0345.PNG`; эдгээр нь UI-ийн өмнөх/дараах дэлгэц биш, Expo render-error overlay-ууд байна.

| Screenshot | Харагдсан асуудал | Хариу / шалгалт |
| --- | --- | --- |
| `IMG_0343.PNG` | `App.js`-ийн `NavigationContainer` тодорхойлогдоогүй render error | Import-ийн асуудал өмнөх засварт залруулагдсан. `npm run typecheck` ба iOS Expo export амжилттай. |
| `IMG_0344.PNG` | `MarketplaceScreen.js` дээр `radii` тодорхойлогдоогүй render error | `radii` import өмнөх засварт нэмэгдсэн. iOS bundle export амжилттай. |
| `IMG_0345.PNG` | Дээрх Marketplace render алдааны component/call stack үргэлжлэл | Дээрх `radii` засварын дараа bundle дахин амжилттай экспортлогдсон. |

Бодит simulator/device дээрх дараах зураг байхгүй тул харьцуулсан зураг үүсгээгүй. Төхөөрөмж дээр Expo-г дахин ачаалж, 390×844, 320×568, 768×1024, light/dark, MN/EN, том фонтын харагдацыг гараар баталгаажуулах шаардлагатай. Зургаан зураг гэж дурдсан бусад гурван эх файл энэ шалгалтад олдоогүй.

Скриншотын хоёр render алдааг bundle шалгалтаар баталгаажуулсан ч бүх UI redesign шаардлагын manual QA дуусаагүй; дэлгэрэнгүй үлдсэн ажлууд [UI_NAV_REDESIGN.md](./UI_NAV_REDESIGN.md)-д байна.
