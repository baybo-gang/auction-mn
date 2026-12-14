# Button inventory

Inventory is grouped by source component and repeated data-driven controls. A `*` marks labels supplied by localization, product data, or a mapped option. Dimensions below reflect the pre-migration styles; where a component inherits a style from its caller, the result is explicitly marked mixed.

| File | Screen | Text | Position | Current variant | Current height / radius | New variant |
|---|---|---|---|---|---|---|
| `App.js` | Main tabs | Home, Participation, Add, Profile* | Bottom navigation | Custom `AnimatedPressable`; selected tab is a filled block; Add is raised circle | 68–76 / 24–pill; mixed | `AppButton` ghost tab items; primary Add action |
| `App.js` | Suspended account | Logout* | Center | Custom `AnimatedPressable` | min 48 / 12 | `AppButton` dangerOutline |
| `App.js` | Exit/admin alerts | Cancel, Exit, Admin* | Native alert | `Alert.alert` actions | OS-defined | Native alert; document semantic ghost/danger roles |
| `screens/auth/LoginScreen.js` | Login | Forgot password, Register, Sign in* | Form/footer | Raw `TouchableOpacity`; `PrimaryActionButton` | 36–52 / 8–16; mixed | `TextButton`; one `AppButton` primary lg |
| `screens/auth/RegisterScreen.js` | Register | Terms, Privacy, Login, Continue* | Form/footer | Raw `TouchableOpacity`; `PrimaryActionButton` | 36–52 / 8–16; mixed | `TextButton`; one `AppButton` primary lg |
| `screens/auth/ForgotPasswordScreen.js` | Forgot password | Send code* | Form footer | `PrimaryActionButton` | 52 / 16 | `AppButton` primary lg |
| `screens/auth/VerifyEmailScreen.js` | Email OTP | Verify, Resend, Change email, Not now* | Form/footer | `PrimaryActionButton`; raw `TouchableOpacity` | 36–52 / 8–16; mixed | `AppButton` primary lg; `TextButton` |
| `screens/auth/ResetPasswordScreen.js` | Password reset | Verify, Resend, Reset* | Form/footer | `PrimaryActionButton`; raw `TouchableOpacity`; native alert | 36–52 / 8–16; mixed | `AppButton` primary lg; `TextButton`; native alert |
| `screens/user/MarketplaceScreen.js` | Home | Category*, filter*, sort*, search clear, refresh, notification, see more* | Header, filters, cards | Custom `AnimatedPressable`; some icon-only controls | 36–56 / 8–24; mixed | `IconButton`, `TextButton`, `AppButton` sm secondary/outline |
| `screens/user/MarketplaceScreen.js` | Home | Product/offer cards* | Feed | Custom `AnimatedPressable` card surface | 56+ / 12–24; mixed | `PressableSurface` (non-button card interaction) |
| `screens/user/MarketplaceScreen.js` | Search/filter sheets | Close, sort*, category*, apply/reset* | Modal/sheet | Custom `AnimatedPressable`; `TouchableWithoutFeedback` backdrop | 36–56 / 8–24; mixed | `IconButton`, `AppButton` sm/secondary, `DismissibleBackdrop` |
| `screens/user/ParticipationScreen.js` | Participation | Bids, Saved, Results; Browse/Login* | Tabs, empty state | Custom segmented buttons; `PrimaryActionButton`; notification icon | 44–56 / 12–pill | `AppButton` segmented; `IconButton`; one primary |
| `screens/user/ProductDetailScreen.js` | Listing detail/auction | Back, image thumbnails, favorite, bid, pay, admin/review/delete actions* | Header, image gallery, sticky footer, sheets | Raw `TouchableOpacity`; custom pressables; inline dynamic styles | 36–56 / 8–24; mixed | `IconButton`, `AppButton` lg sticky primary, secondary/outline/danger; `PressableSurface` for gallery |
| `screens/user/ProductDetailScreen.js` | Bid/payment sheets | Confirm, Cancel, wallet/QPay/status actions* | Dialog/sheet | Custom/raw pressables | 36–56 / 8–24; mixed | `AppButton` primary/ghost/outline with equal-width dialog actions |
| `screens/user/ListingEditorScreen.js` | Create listing | Steps, categories, auction/duration/condition/shipping choices* | Wizard content | Custom `AnimatedPressable`; custom selection chips/cards | 36–56 / 8–24; mixed | `AppButton` secondary/outline selectors with shared selected state |
| `screens/user/ListingEditorScreen.js` | Create listing | Previous, Next, Publish* | Sticky footer | Custom buttons with unequal implicit width | 52–56 / 12–pill | Equal-width outline/primary lg pair |
| `screens/user/ListingEditorScreen.js` | Create listing | Digit/series choices, image add/remove, tags, location* | Form, picker sheets | Custom pressables; raw `TouchableWithoutFeedback` backdrop | 36–56 / 8–24; mixed | `AppButton` sm/outline; `IconButton`; `DismissibleBackdrop` |
| `screens/user/ListingEditorScreen.js` | Discard/error alerts | Discard, Cancel, Save, Retry* | Native alert | `Alert.alert` actions | OS-defined | Native alert; document ghost/danger/primary roles |
| `screens/user/ProfileScreen.js` | Profile | Edit profile, wallet/top-up, save, login, admin, feedback, logout* | Header, profile actions/footer | `PrimaryActionButton`; custom pressables | 36–56 / 8–24; mixed | `AppButton` primary/secondary/dangerOutline |
| `screens/user/ProfileScreen.js` | Profile/settings | Profile sections, theme, legal accordion, feedback type, close* | Grouped lists, forms, modal | Custom pressables; some rows have independent borders | 36–72 / 8–24; mixed | `ListRow`; `AppButton`; `IconButton`; `TextButton` |
| `screens/user/ProfileScreen.js` | Profile dialogs | Save, Cancel, Logout, Delete account* | Dialog/alert | Native `Alert.alert`; custom modal buttons | OS-defined / mixed | Native alert; ghost + primary/danger actions |
| `screens/user/MyListingsScreen.js` | My listings | Filter, sort, edit, view, delete, expand, add listing* | Header, listing cards | Raw `TouchableOpacity`; custom pressables | 36–56 / 8–24; mixed | `IconButton`, `ListRow`, `AppButton`; `PressableSurface` for cards |
| `screens/user/ActivityScreen.js` | Activity/help | Tabs, FAQ, open product, login* | Tabs, accordion, feed | Raw `TouchableOpacity`; custom pressables | 36–56 / 8–24; mixed | `AppButton` segmented/ghost; `ListRow`; `PressableSurface` |
| `screens/user/NotificationsScreen.js` | Notifications | Open, menu, delete/read actions, close* | Feed, context menu | Raw `TouchableOpacity`; `TouchableWithoutFeedback` backdrop | 36–56 / 8–24; mixed | `ListRow`, `IconButton`, `AppButton` dangerOutline; `DismissibleBackdrop` |
| `screens/user/WatchlistScreen.js` | Saved items | Tabs, info/legal/guide links, open product* | Header, links, feed | Raw `TouchableOpacity`; custom pressables | 36–56 / 8–24; mixed | `ListRow`, `AppButton` segmented/ghost; `PressableSurface` |
| `components/AuthScreenLayout.js` | Auth shared | Back, guest browse* | Header/footer | Raw `TouchableOpacity` | 36–44 / 8–12 | `IconButton`; `TextButton` |
| `components/FeedCard.js` | Feed shared | Open card/image* | Card | Raw `TouchableOpacity` | 56+ / 12–24 | `PressableSurface` |
| `components/FormField.js` | Forms | Show/hide password, clear* | Input trailing icon | Raw `TouchableOpacity` | 36–44 / 8–12 | `IconButton` |
| `components/LanguageFlagSwitch.js` | Language setting | Mongolian/English* | Settings row | Raw `TouchableOpacity` | 36–48 / mixed | `AppButton` sm secondary/outline |
| `components/WalletModal.js` | Wallet | Close, top up, transaction history, payment link* | Modal/sheet | Raw `TouchableOpacity`; `TouchableWithoutFeedback` | 36–56 / 8–24; mixed | `IconButton`; `AppButton` lg primary + ghost; `DismissibleBackdrop` |
| `components/AnimatedPressable.js` | Shared legacy control | Caller-provided children* | Across app | Custom generic pressable | Caller-defined / mixed | Removed; use shared UI components |
| `components/PrimaryActionButton.js` | Shared legacy control | Caller-provided label* | Across app | Custom primary button | 52 / 16–24 | Removed; `AppButton` primary |
| `components/SegmentedControl.js` | Shared selector | Caller-provided options* | Participation | Custom segmented pressables | 44–56 / 12–16 | Shared `AppButton` selectors |
| `Alert.alert` calls | Auth, profile, listings, editor, detail, wallet, navigation | Dynamic confirm/cancel/error actions* | Native dialogs | OS-provided button styles | OS-defined | Keep native dialog controls; classify destructive vs default action |

## Standardized deviations to remove

- `AnimatedPressable` and `PrimaryActionButton` allow caller-defined dimensions, radius, and colors.
- Raw touchables are used in screens and shared components.
- Profile menu rows, feedback, logout, theme choices, and legal rows each have independent styles.
- Listing editor footer buttons, dialog actions, and card-level actions do not share equal-width/size rules.
- Several handlers build native `Alert.alert` action arrays; these are OS controls and cannot be styled as React Native button components.
