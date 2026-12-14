# Button system

## What changed

Button sizing, variants, disabled/loading feedback, press animation, and accessibility
are now centralized in `src/constants/theme.js` and `src/components/ui/`.
Navigation routes, server APIs, save behavior, brand colors, and fonts were not
changed.

| Before | New system |
|---|---|
| Caller-defined `AnimatedPressable` and `PrimaryActionButton` styles | Removed; use `AppButton`, `IconButton`, `TextButton`, or `ListRow` |
| Mixed button heights (36–56 dp), radii (8–24 dp), and label sizes | `lg` 52/16, `md` 48/15, `sm` 36/13; radius 12 |
| Different icon-only hit areas and radii | `IconButton` is 44×44 dp, radius 22, icon 22 |
| Individual disabled colors and changing button dimensions | Stable token dimensions; disabled opacity animates to 0.4 |
| Several bespoke press animations | Shared short press feedback; card surfaces use `PressableSurface` |

`docs/BUTTON_INVENTORY.md` lists the baseline control groups, their former styles,
and their target variants. Mapped/dynamic controls are grouped by component instead
of repeating one row per item.

## Components

| Component | Props / behavior |
|---|---|
| `AppButton` | `variant`, `size`, `label`, `icon`, `loading`, `disabled`, `fullWidth`, `onPress`, `accessibilityLabel`; also supports custom `children` for compact structured labels. |
| `IconButton` | `icon`, `onPress`, `variant`, `accessibilityLabel` (required; throws when missing). Uses the 44 dp icon-button token. |
| `TextButton` | `label`, `onPress`, optional `accessibilityLabel`, `disabled`, `size`; ghost/link style. |
| `ListRow` | `icon`, `title`, `subtitle`, `trailing`, `onPress`, `variant` (`default` / `destructive`), `disabled`, `showChevron`; fixed 56 dp row. |
| `PressableSurface` | Reserved for interactive cards, image previews, and other non-button surfaces; not a replacement for action buttons. |
| `DismissibleBackdrop` | Modal/sheet backdrop with a themed fade and an accessible dismiss action. |

### Variants and sizes

| Variant | Visual role |
|---|---|
| `primary` | Primary surface and on-primary label; use once per screen state. |
| `secondary` | 10% primary tint and primary label. |
| `outline` | Surface background, 1 dp stroke, primary label. |
| `ghost` | No background; primary label. |
| `danger` | Danger surface and inverse label; reserve for confirmed destructive actions. |
| `dangerOutline` | Surface background and danger stroke/label. |

| Size | Height | Label |
|---|---:|---:|
| `lg` | 52 dp | 16 dp, weight 500 |
| `md` | 48 dp | 15 dp, weight 500 |
| `sm` | 36 dp | 13 dp, weight 500; 4 dp vertical hit slop |

All button sizes use radius 12, 16 dp horizontal padding, 20 dp icons, and 8 dp
icon/label spacing. Side-by-side wizard and payment actions use equal flex widths.

## Animation and accessibility

| Interaction | Duration | API |
|---|---:|---|
| Button press-in (scale 1 → 0.97, opacity 1 → 0.9) | 100 ms | React Native `Animated.timing`, native driver |
| Button release | Spring, clamped | React Native `Animated.spring`, native driver |
| Disabled opacity | 150 ms | React Native `Animated.timing`, native driver |
| Loading label/spinner cross-fade | 120 ms | React Native `Animated.timing`, native driver |
| List-row pressed background | 120 ms | React Native `Animated.timing` |
| Modal backdrop | 200 ms | React Native `Animated.timing` |
| Android row/button feedback | Platform-native | `android_ripple` |

`useReducedMotion` suppresses press scaling/spring motion. `IconButton` requires an
accessible label; standard controls expose button role, disabled/busy state, and
stable one-line labels. Primary/secondary/danger presses use light haptics; rejected
async actions trigger error haptics and are logged.

## Screen changes

- Auth forms use shared primary actions and text links.
- Profile settings use grouped `ListRow`s; feedback and logout are vertically
  separated, and destructive profile actions use the danger-outline treatment.
- Marketplace category, carrier, sort, picker, and refresh actions use shared
  buttons; product tiles remain interactive surfaces. Extra nested card/image zoom
  and bounce feedback was removed from the active product-tile path.
- Participation empty states use one primary action.
- Listing editor uses equal-width sticky previous/next or previous/publish actions,
  keeps safe-area padding, and uses shared controls for selection, image, and tag
  actions.
- Product detail uses shared controls for bidding, payment choices, owner/admin
  actions, and icon navigation. Admin removal asks for confirmation before calling
  the existing removal action.
- Raw React Native touchables are no longer used under `src/screens`; raw
  `Pressable` is confined to the shared UI implementation.
- `AnimatedPressable.js` and `PrimaryActionButton.js` were removed.

## Validation and outstanding device checks

| Check | Result |
|---|---|
| `npm run lint` (button guard + localization lint) | Passed |
| `npm run typecheck` | Passed |
| `npm run test:buttons` | 4 tests passed |
| `npx expo export --platform ios` | Passed; bundle produced successfully (generated `dist/` removed afterward). |
| 320×568, 390×844, 430×932 at font scales 1.0 and 1.3 | Not run; truncation/layout behavior is unverified on devices. |
| Expo visual review and 60 fps Perf Monitor measurement | Not run; performance and device rendering are unverified. |
| `git diff --stat` | Unavailable: the current workspace directory is not a Git repository. |

## Change inventory

Changed areas include shared UI components and tokens, auth/profile/user screens,
Marketplace and ListingEditor controls, ProductDetail actions, localization lint
integration, and button inventory/report documentation. The repository metadata
needed to calculate a trustworthy Git diff statistic is absent from this workspace.
