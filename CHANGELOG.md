# Changelog

## Unpublished

- Expo SDK 59: develops and tests against SDK 59 and React Native 0.89. SDK 58 stays supported.
- Android: occlusions from display cutouts, divisions from separating folds, and the safe area, with the duration of system bar animations. Worklet listeners run on the UI thread as on iOS.
- Web: the safe area from `env(safe-area-inset-*)` and divisions from the Viewport Segments API.
- iOS: one report per run loop turn. Rotating used to send up to three, two of them half-updated, such as the safe area on the new side while `verticalBar` still named the old one.

## 0.1.0

- First release: occlusions, divisions, the vertical bar side and the safe area on iOS, as React state (`useRegions`) and on the UI thread (`useAnimatedRegions`, `addRegionsWorkletListener`), plus `useSideClearance` and `sideClearance` for bands that dodge only what overlaps them.
