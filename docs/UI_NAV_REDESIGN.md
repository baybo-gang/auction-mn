# UI and navigation redesign — progress report

## Өмнөх ба одоогийн навигац

**Өмнө:** `MainTabs` нь Home, seller listings болон saved/bids холилдсон Participation stack, + action, Profile-тэй. Идэвхтэй tab хөдөлгөөнт pill ашиглаж, tab-ийн icon/label-ийн ард давхардах боломжтой байв. OTP болон recovery auth route байгаагүй.

**Одоо:** Дөрвөн tab хэвээр; Participation-ийн root нь buyer-only `ParticipationScreen` болсон (Миний санал, Хадгалсан, Үр дүн). Seller `MyListingsScreen` Profile stack-д үлдсэн. Доод навигаци хөвөгч дугуй dock болсон: сонгосон tab icon/indicator spring animation-тай, Нэмэх нь тусдаа өргөгдсөн action. Add route modal-аар доороос нээгдэнэ. Profile/Wallet/Settings дэд route-ууд зүүн талын буцах товчтой; Profile menu хэсгүүдээр бүлэглэгдсэн. Appearance сонголт Тохиргоо → Дэлгэц ба хэл дотор бий. Дэлгэрэнгүй route-ууд [NAVIGATION_MAP.md](./NAVIGATION_MAP.md)-д.

## Энэ хэсэгт хэрэгжүүлсэн

- Оролцоо дэлгэцэд санал, хадгалсан, дууссан үр дүнгийн тусдаа view, count, хоосон төлөв, Нүүр рүү CTA, pull-to-refresh нэмэв.
- Бараа нэмэх болон дуудлагад бүртгүүлэх/санал өгөх үйлдлийн verification guard, баталгаажуулах banner нэмэв.
- Нүүр, Оролцоо, Бараа нэмэх, Профайл дахь товч/сонголтууд нэг spring-based press response ашиглана. Оролцооны filter-ийг авсаархан animated segmented control болгож, Add form-ийн алхам болон publish/back actions-д хүрэх area-г нэг мөр болгосон.
- Seller бараанууд Оролцоо root-д харагдахгүй, Profile-ийн барааны route-д үлдэнэ. Primary action 52 px, бусад hit target 44 px-ээс багагүй.
- Auth дэлгэц, server flow, алдааны mapping ба шалгалтыг [AUTH_REDESIGN.md](./AUTH_REDESIGN.md)-д тайлагнав.

## Үлдсэн UI ажлууд

Бодит төхөөрөмж дээрх 320/390/768 px, том фонт, light/dark, MN/EN харагдацын QA хийгдээгүй. Бүх жагсаалтад refresh/15 секундийн timeout болон offline banner, тусгай дуудлагын өрөө/үр дүнгийн дэлгэц үлдсэн. Итгэлийн онооны оноолтын дүрмийг өөрчлөөгүй.

## Өөрчлөлтийн хязгаар

Хамааралтай файлууд: `App.js`, `src/constants/theme.js`, `src/components/AnimatedPressable.js`, `src/components/PrimaryActionButton.js`, `src/components/SegmentedControl.js`, `src/screens/user/{Marketplace,Participation,ListingEditor,Profile}Screen.js`, `src/i18n/{mn,en}.ts`.
