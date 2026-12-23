# expo-dodge

Live positions of the camera island, the iPhone Duo's status bar rail, the fold and the safe area, delivered to Reanimated on the UI thread. Use it to move UI out of their way in the same frame the system moves them.

- **Occlusions**: where the system hides content, such as the Dynamic Island, wherever it sits on the current device and orientation.
- **Divisions**: seams that split the display, such as the fold of an unfolded iPhone Duo.
- **Vertical bar**: which side holds the status bar column on devices like the iPhone Duo, or `null` while it runs along the top.
- **Safe area**: the window's insets, which include the vertical bar while it shows.
- **Duration**: how long the system animates the change, so you can move in step.

## Why

`react-native-safe-area-context` and `expo-status-bar` report these values on the JS thread, after a render. When the rail slides from one side to the other, or the fold opens, anything that reads them lags the system by a frame or more. `expo-dodge` runs your worklet on the UI thread in the frame UIKit makes the change, with no JS hop, and keeps reading every frame while the system animates, then stops so an idle app pays nothing.

## Requirements

- Expo SDK 58 or later, with the New Architecture.
- Reserved regions and the vertical bar need the iOS 27.1 SDK (Xcode 27.1) and an iOS 27.1 device or simulator. Older iOS still reports the safe area.
- Android reports display cutouts, and a navigation bar on the left or right side (three-button
  navigation in landscape), as occlusions, a separating fold or hinge (half-open, or a
  physical hinge) as a division, and the system bars and cutouts as the safe area. Its
  `verticalBar` is always `null`, and `margins` are zero. Frames are in window coordinates, so
  they line up with your views when the app draws edge to edge, as Expo apps do by default.
- Web reports the safe area from `env(safe-area-inset-*)` (it stays 0 without
  `viewport-fit=cover` in the viewport meta tag) and the fold from the Viewport Segments API, where
  the browser supports it. It has no occlusions, and `verticalBar` is `null`. Static rendering
  reports `emptyRegions`, so the first client render can differ from the server's.
- `expo-dodge/reanimated` needs `react-native-reanimated` 4 and `react-native-worklets`.

This package has native code, so it needs a development build; it does not run in Expo Go.

## Install

```sh
npx expo install expo-dodge
```

## Use

### In an animation (UI thread)

```tsx
import { useAnimatedRegions, withSystemTiming } from 'expo-dodge/reanimated';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

function Controls() {
  const regions = useAnimatedRegions();
  const style = useAnimatedStyle(() => {
    const current = regions.get();
    return {
      transform: [{ translateX: withSystemTiming(current.safeArea.left, current) }],
    };
  });
  return <Animated.View style={style}>{/* … */}</Animated.View>;
}
```

Animate `transform` and `opacity` from the regions, so dodging never triggers a layout pass.

`withSystemTiming` moves in step with the system: on iOS it replays the curve UIKit animates the
change with, from the moment UIKit started it, which is often a frame or more before the change
reaches you. Where there is no curve to follow (Android, web, changes UIKit doesn't animate), it falls
back to `withTiming` over `duration`.

### A row, a footer or a toolbar that clears what overlaps it

Most UI only needs to dodge what sits beside it. `useSideClearance` takes a band of the screen and
returns how far to keep in from each side, as shared values. A row below the iPhone Duo's status
column keeps the full width, and one scrolling up toward it starts stepping aside 32 points early, in
step with the scroll, so it is already clear when it gets there.

```tsx
import { useSideClearance } from 'expo-dodge/reanimated';
import Animated, { useAnimatedStyle, useDerivedValue } from 'react-native-reanimated';

function Row({ index, scrollOffset }: { index: number; scrollOffset: SharedValue<number> }) {
  // The band's top edge on screen, in points.
  const top = useDerivedValue(() => index * 56 - scrollOffset.get());
  const { left, right } = useSideClearance(top, 56);
  const labelStyle = useAnimatedStyle(() => ({ transform: [{ translateX: left.get() }] }));
  const buttonsStyle = useAnimatedStyle(() => ({ transform: [{ translateX: -right.get() }] }));
  // …
}
```

For a bar on the keyboard, derive `top` from the keyboard's height instead. Changes the system makes,
such as the rail moving on rotation, follow UIKit's timing. `{ lead }` sets how early the band starts
stepping aside; with `lead: 0` it steps aside only once it overlaps, over 220 ms (`{ duration }` sets
it). The first value and every change under Reduce Motion land at once. For the raw numbers in your
own worklet, call `sideClearance(regions, top, height, screenWidth, lead?)`.

- `{ inset: 16 }` takes off the 16 points of padding your row already has, so it only moves the rest
  of the way.
- `{ fallback: 'safeArea' }` keeps clear of the side safe areas where occlusions aren't reported (iOS
  before 27.1, a build without the iOS 27.1 SDK, web). Both sides stay 0 there without it. For other
  room, pass a derived value of `{ left, right }`.

### A bar that goes all the way up

On an upright iPhone the island sits in the middle, beside neither end of a full-width bar, so moving
the ends in doesn't help. `useTopClearance` returns how far down to start instead, and 0 when nothing
sits there, as in landscape or on the iPhone Duo.

```tsx
import { useSideClearance, useTopClearance } from 'expo-dodge/reanimated';

const highest = useTopClearance({ fallback: 'safeArea' });
const top = useDerivedValue(() => Math.max(y.get(), highest.get()));
const { left, right } = useSideClearance(top, 52);
```

As with the sides, `{ fallback: 'safeArea' }` stays below the top safe area where occlusions aren't
reported. Without it the result is 0 there, even under an island.

### Two panes around the fold

```tsx
import { useFold } from 'expo-dodge';

const fold = useFold();
if (fold) {
  return (
    <View style={{ flex: 1, flexDirection: fold.direction, gap: fold.gap }}>
      <View style={{ flexBasis: fold.first }}>{/* … */}</View>
      <View style={{ flexBasis: fold.second }}>{/* … */}</View>
    </View>
  );
}
```

It is `null` while nothing splits the screen, as when an iPhone Duo lies flat. The sizes are for a
view that fills the window.

### Your own worklet

For your own worklet instead of a shared value:

```ts
import { addRegionsWorkletListener } from 'expo-dodge/reanimated';

const subscription = addRegionsWorkletListener((regions) => {
  'worklet';
  offset.set(regions.verticalBar === 'left' ? regions.safeArea.left : 0);
});
// later
subscription.remove();
```

The worklet also runs once with the current regions right after you subscribe.

### In React state (JS thread)

```tsx
import { useRegions } from 'expo-dodge';

const { verticalBar, safeArea } = useRegions();
```

Fine for choosing a layout. For anything that moves, use the Reanimated API.

## API

| Export                                                    | From                    | What it does                                                    |
| --------------------------------------------------------- | ----------------------- | --------------------------------------------------------------- |
| `useAnimatedRegions()`                                    | `expo-dodge/reanimated` | Shared value with the live regions, updated on the UI thread.   |
| `withSystemTiming(toValue, regions)`                      | `expo-dodge/reanimated` | Animates a value in step with the system's own animation.       |
| `useSideClearance(top, height, options?)`                 | `expo-dodge/reanimated` | Animated room to keep on each side of a band of the screen.     |
| `sideClearance(regions, top, height, screenWidth, lead?)` | `expo-dodge/reanimated` | The same, as a worklet returning plain numbers.                 |
| `useTopClearance(options?)`                               | `expo-dodge/reanimated` | Animated room to keep above a bar for an island in the middle.  |
| `topClearance(regions, screenWidth)`                      | `expo-dodge/reanimated` | The same, as a worklet returning a plain number.                |
| `addRegionsWorkletListener(worklet)`                      | `expo-dodge/reanimated` | Runs a worklet on the UI thread on every change.                |
| `useRegions()`                                            | `expo-dodge`            | The regions as React state.                                     |
| `useFold()`                                               | `expo-dodge`            | The fold's direction, gap and the size of each half, or `null`. |
| `addRegionsListener(listener)`                            | `expo-dodge`            | JS-thread change listener.                                      |
| `getRegions()`                                            | `expo-dodge`            | The current regions, synchronously.                             |
| `isAvailable()`                                           | `expo-dodge`            | Whether this build and OS can report occlusions.                |
| `emptyRegions`                                            | `expo-dodge`            | What builds without the native module report, such as Expo Go.  |

All frames are in points (dp on Android, CSS pixels on web), in the root view's (key window's) coordinates, left to right. `verticalBar` is resolved to `'left'` or `'right'` for right-to-left layouts too. A region's `frame` already includes its `margins`.

```ts
type Regions = {
  occlusions: { frame: Rect; margins: Insets }[];
  divisions: { frame: Rect; margins: Insets }[];
  verticalBar: 'left' | 'right' | null;
  safeArea: Insets;
  duration: number; // seconds until the system's animation of this change ends
  // iOS only, otherwise null. beginTime is CACurrentMediaTime seconds; curve is cubic-bezier().
  animation: {
    beginTime: number;
    duration: number;
    curve: [number, number, number, number];
  } | null;
};
```

## How it works

UIKit posts no notification when reserved regions move. The module adds an invisible view that fills the key window and re-reads the regions when UIKit lays it out or changes its safe area, when a trait that moves the vertical bar changes, when the window scene's geometry changes, and on hinge updates. UIKit moves these in separate callbacks, so the module reads once when the run loop turn ends and reports where they landed, with the longest animation duration seen that turn and the Core Animation animation UIKit attached to the invisible view. After each change a display link keeps reading every frame until the values hold still for 12 frames, then stops. Changes it finds while UIKit's animation still runs carry that animation and the time left, so listeners keep animating instead of jumping.

On Android an invisible view in the window's decor view receives the window insets, and Jetpack WindowManager reports folds. A system bar animation gives the change its duration. On web the module re-reads on `resize`, and worklets run on the JS thread, as all Reanimated worklets do there.

## Example

```sh
cd example
pnpm install
pnpm ios
```

Six screens dodge what the system reserves: an inbox, a contact form with a keyboard toolbar, a map sheet, an address bar, a floating video and a player that parts around the fold.

The panel at the bottom changes how they dodge: in step with your finger, eased, on a spring, by shrinking or by fading away. The screens that dodge sideways all start from the same `useSideClearance` value, in `example/demos/motion.ts`. The button on the right draws the occlusions in red, the divisions in blue and the safe area as a dashed green outline.

## Releasing

Every push to `main` that passes CI updates a draft GitHub release, with the next version and the notes worked out from the commits: `feat` bumps the minor version, `fix` and `perf` the patch. Notes under `## Unreleased` in `CHANGELOG.md` go on top as highlights.

Publish the draft to release it. The release workflow publishes to npm with provenance, then commits the version and the notes to `main`. A pre-release goes out under the `next` tag and leaves `main` alone.

## License

MIT
