# Auction.mn navigation and layout

This map reflects the current implementation in `App.js`, the screen navigation calls, and `src/constants/theme.js`.

## Navigator structure

The root native stack contains the user tabs, auth screens, the listing editor modal, and the admin modal. Each user tab keeps a nested stack.

| Navigator | Routes | Screen / behavior |
| --- | --- | --- |
| Root | `MainTabs` | Four tabs: Home, Participation, Create (+), Profile |
| Root | `Login`, `Register`, `VerifyEmail`, `ForgotPassword`, `ResetPassword` | Full-screen auth flows; tab bar is hidden |
| Root | `ListingEditor` | Full-screen modal opened by the + action |
| Root | `Admin` | Modal admin stack; entry checked against role/status |
| HomeTab | `Marketplace`, `ProductDetail`, `AuctionRoom`, `AuctionResult`, `Notifications` | Room/result routes currently alias `ProductDetailScreen` |
| ParticipationTab | `Participation`, `ParticipationDetail`, `ProductDetail`, `AuctionRoom`, `AuctionResult`, `Notifications` | Buyer-facing bids/saved/results view; detail routes use `ProductDetailScreen` |
| ProfileTab | `Profile`, `ProfileEdit`, `Wallet`, `MyListings`, `Activity`, `Watchlist`, `Settings`, `Legal`, `Guide`, `Standards`, `ProductDetail`, `Notifications` | Profile landing groups account, payment, preference, and help links; subsection screens use a leading back action; `MyListings` remains the seller listing manager |
| Admin | `AdminProducts`, `ProductDetail`, `Activity`, `Notifications` | `Activity` starts at the audit section |

Product routes take `{ productId }`; listing edit takes optional `{ productId }`; profile routes take `{ initialSection }`. OTP routes take `{ email }`. `VerifyEmail` also accepts `source: 'register'` to return to the preserved registration form when changing an address.

## Authentication and access

- `navigateToLogin` climbs to the root navigator and stores an optional, one-time return destination.
- Verified login resets the stack to `MainTabs`, then resumes saved listing creation, auction joining, bidding, or a provided screen.
- An unverified login opens `VerifyEmail` above `MainTabs`; after verification the same return destination resumes.
- `navigateToVerifyEmail` preserves a protected action for signed-in but unverified users. +, auction registration, and bidding route there before performing the action.
- Guests can browse the app. Unverified users see the verification banner; protected client and server actions still require verified email.
- Suspended users see a dedicated screen. The Admin check is a client UI guard, not a replacement for server authorization.
- Return destinations are one-time and expire after 15 minutes; they are not persisted across restarts. Choosing guest browsing clears them.

## Tabs, back, and links

- The + item is a button action rather than an active tab. Guests go to Login, unverified users go to verification, and verified users open `ListingEditor`.
- Reselecting a nested tab pops it to its root; reselecting Home also refreshes state. Other tab stacks remain mounted.
- The tab bar is a floating rounded dock with spring-animated icon/selection indicator. The central Add action is elevated and opens the editor modal without becoming a selected tab; dock content is 68 px plus safe-area spacing.
- Profile navigation follows grouped list rows: account/activity, payments, preferences, and help/legal. Appearance (Light, Dark, or System) and language are together under Profile → Appearance & language; theme choice is persisted and System follows the device setting.
- Profile subsections hide the marketplace brand bar and show a leading back control. Primary actions are elevated 52 px controls; other actions keep at least 44 px hit targets and use press spring/scale feedback.
- Android back in Login asks before exiting. At the Main tab root it returns to Home, then asks before exiting. Verification intercepts back/removal and asks whether to leave.
- `NavigationContainer` handles `auction://` and `auctionmn://`; configured paths include auction detail/room/result aliases, participation, profile/edit, profile/wallet, profile/listings, profile/settings, profile/legal, profile/guide, profile/safety, saved items, notifications, and auth routes.
- Push-notification response routing is not implemented. Checkout opens an external URL.

## Layout tokens and limits

Shared tokens are in `src/constants/theme.js`: spacing 4–32 px, 56 px headers, 44 px minimum touch size, 48 px inputs, 52 px primary actions, and 68 px tab dock content. `AppShell` applies responsive content width, keyboard avoidance, and safe areas. Auth screens use 16 px phone and 24 px tablet horizontal padding, a 480 px maximum form width, 48 px fields, 12 px field corners, and safe-area-aware scrolling.

Known incomplete UI items: all-list refresh behavior, dedicated auction room/result screens, and device-size/font-scale visual QA remain outstanding.
