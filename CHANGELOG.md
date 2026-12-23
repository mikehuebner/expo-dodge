# Changelog

## Unreleased

- Android: a navigation bar on the left or right side, as three-button navigation sits in landscape, is reported as an occlusion, so `useSideClearance` keeps clear of it.
- `useSideClearance` takes a `fallback`, followed where occlusions aren't reported (iOS before 27.1, builds without the iOS 27.1 SDK, web) instead of 0: `'safeArea'` for the side safe areas, or your own derived value.
- `useSideClearance` takes an `inset`, the padding the content already has, and returns only the room it still needs.
- `useTopClearance` and `topClearance`: how far down a full-width bar must start to clear an island in the middle of the top edge.
- `useFold`: the fold's direction, gap and the size of each half, ready for a two-pane layout.
- Fixed `sideClearance` and `useSideClearance` treating an island in the middle of the screen as if it were on the right, which pushed a bar more than half the screen aside on an upright iPhone.
- Fixed `useSideClearance` jumping instead of following the system's timing when a rotation changes the window's width.
- Fixed `sideClearance` adding a region's `margins` a second time. The system's `frame` already includes them.
- Each `expo-dodge/reanimated` export has its own file, so a tree-shaking bundler keeps only what you import. They used to ship together, because the worklets Babel plugin's output can't be dropped from a file that is in use.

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
