# How it works

You don't need any of this to use the package. It is here for contributors and the curious.

## The path of a change

1. The system moves something: a rotation, a fold, a status bar that changes sides.
2. Native code reads the new regions on the main thread.
3. It runs your worklets right there, on Reanimated's UI runtime. No JS hop, so it is the same frame.
4. If anything listens on the JS thread, such as `useRegions`, it gets an event afterwards.

Libraries that report through the JS thread, such as `react-native-safe-area-context`, need a render first, so they trail the system by a frame or more.

## iOS

Code: [`ios/RegionsObserver.swift`](../ios/RegionsObserver.swift)

**Noticing a change.** An invisible view fills the key window and reads the reserved regions in `updateConstraints()`. UIKit tracks that read and runs the method again when a region changes, however late, as when a Live Activity returns to the column after a fold. The module reads the regions again then, and when:

- UIKit lays that view out or changes its safe area
- a trait that moves the vertical bar changes
- the window scene's geometry changes
- the hinge moves

**Reading once.** UIKit moves the regions, the safe area and the vertical bar in separate callbacks, with half-updated values in between. The module waits for the run loop turn to end and reads once, so you only see where they land.

**Matching the animation.** UIKit animates the invisible view along with everything else. The module copies that animation's start, duration and curve into `regions.animation`, and `withSystemTiming` replays it.

**Following.** Some moves are driven frame by frame, and some regions update a frame or two late. After each change a display link reads every frame until the values hold still for 12 frames, then stops. A late change found while the animation still runs carries that animation and the time left, so listeners keep animating instead of jumping.

## Android

Code: [`RegionsObserver.kt`](../android/src/main/java/expo/modules/dodge/RegionsObserver.kt)

An invisible view in the window's decor view receives the window insets, which give the safe area, the camera cutout and a navigation bar on a side. Jetpack WindowManager reports folds. A system bar animation gives a change its duration. Android exposes no curve to replay, so `animation` is `null`.

## Web

Code: [`src/ExpoDodgeModule.web.ts`](../src/ExpoDodgeModule.web.ts)

A hidden element padded with `env(safe-area-inset-*)` gives the safe area, and the Viewport Segments API gives the fold. The module reads them on `resize`, only while something listens. Reanimated runs worklets on the JS thread on web, so there is no UI thread to skip to.

## One worklet per file

The Worklets Babel plugin turns each worklet into code that runs on import, which bundlers can't drop. Anything that shares a file with a worklet ships with it. Each export of `expo-dodge/reanimated` has its own file, so your app only includes what you import.
