# Changelog

## 0.4.0

### Highlights

- `useSideClearance` takes `tabBar: true`, for content on a screen with a native tab bar. The iPhone Duo moves the tab bar into the status bar column and iOS doesn't report it, so content used to slide under it. With the option it keeps clear of the column at every height.


### Features

- Add a tabBar option to useSideClearance ([fd87968](https://github.com/mikehuebner/expo-dodge/commit/fd87968b674c91cf15ead6a66fdff3b07f39e045))


[All changes](https://github.com/mikehuebner/expo-dodge/compare/v0.3.0...v0.4.0)


## 0.3.0

### Highlights

- Android: a navigation bar on the left or right side, as three-button navigation sits in landscape, is reported as an occlusion, so `useSideClearance` keeps clear of it.
- `useSideClearance` takes a `fallback`, followed where occlusions aren't reported (iOS before 27.1, builds without the iOS 27.1 SDK, web) instead of 0: `'safeArea'` for the side safe areas, or your own derived value.
- `useSideClearance` takes an `inset`, the padding the content already has, and returns only the room it still needs.
- `useTopClearance` and `topClearance`: how far down a full-width bar must start to clear an island in the middle of the top edge.
- `useFold`: the fold's direction, gap and the size of each half, ready for a two-pane layout.
- Fixed `sideClearance` and `useSideClearance` treating an island in the middle of the screen as if it were on the right, which pushed a bar more than half the screen aside on an upright iPhone.
- Fixed `useSideClearance` jumping instead of following the system's timing when a rotation changes the window's width.
- Fixed `sideClearance` adding a region's `margins` a second time. The system's `frame` already includes them.
- Each `expo-dodge/reanimated` export has its own file, so a tree-shaking bundler keeps only what you import. They used to ship together, because the worklets Babel plugin's output can't be dropped from a file that is in use.


### Features

- **android:** Report a side navigation bar as an occlusion ([42c6e3b](https://github.com/mikehuebner/expo-dodge/commit/42c6e3b0be3521f82d12b047c78efdf2a6cd014f))
- Let useSideClearance follow a fallback where occlusions aren't reported ([9e5452e](https://github.com/mikehuebner/expo-dodge/commit/9e5452e85845d0d38b9840648ffb6afd7fac1205))
- Add useTopClearance and useFold, and make every export tree-shakable ([d1fcffc](https://github.com/mikehuebner/expo-dodge/commit/d1fcffca97dd78e3c80f249f07015d2a35fe06fa))

### Fixes

- **ios:** Re-read the regions just after a fold or a turn ([ef3a612](https://github.com/mikehuebner/expo-dodge/commit/ef3a612b9061fb46f02c278b8ffe1c0fbd16d5df))
- Keep useSideClearance on the system's timing through a rotation ([77176d5](https://github.com/mikehuebner/expo-dodge/commit/77176d5842bae3679a385b2624b5de638282d94e))
- **web:** Don't leak a listener whose first call throws ([91200f9](https://github.com/mikehuebner/expo-dodge/commit/91200f9e809df1e431ba5339c763fbdb0746c980))
- Don't miss a change while useRegions subscribes ([cf44a83](https://github.com/mikehuebner/expo-dodge/commit/cf44a83cf41cfbc9ca66f0873b99f055cd835244))
- Open the source on Go to Definition ([855eb75](https://github.com/mikehuebner/expo-dodge/commit/855eb75c266e8e6f2c89ab37fae74213ae33c6fd))


[All changes](https://github.com/mikehuebner/expo-dodge/compare/v0.2.0...v0.3.0)


## 0.2.0

- Expo SDK 59: develops and tests against SDK 59 and React Native 0.89. SDK 58 stays supported.
- Android: occlusions from display cutouts, divisions from separating folds, and the safe area, with the duration of system bar animations. Worklet listeners run on the UI thread as on iOS.
- Web: the safe area from `env(safe-area-inset-*)` and divisions from the Viewport Segments API.
- `withSystemTiming(toValue, regions)` and `Regions.animation`: on iOS, animate along UIKit's own curve from the moment UIKit started, instead of starting a separate timing a frame or more late.
- `useSideClearance` steps a band aside as it approaches a region, in step with its position, so a scrolled row is clear when it arrives instead of sliding out of the way after it overlaps. `{ lead }` sets the distance, 32 points by default; `lead: 0` keeps the old timed behavior. `sideClearance` takes the same `lead`.
- iOS: `duration` is now the time left in UIKit's animation, so `withTiming` over it ends when UIKit does.
- iOS: a region UIKit updates a frame after the rest of a rotation no longer arrives with `duration: 0`, which made listeners cut the running animation short and jump to the end.
- iOS: one report per run loop turn. Rotating used to send up to three, two of them half-updated, such as the safe area on the new side while `verticalBar` still named the old one.

## 0.1.0

- First release: occlusions, divisions, the vertical bar side and the safe area on iOS, as React state (`useRegions`) and on the UI thread (`useAnimatedRegions`, `addRegionsWorkletListener`), plus `useSideClearance` and `sideClearance` for bands that dodge only what overlaps them.
