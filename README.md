# expo-dodge

Move your UI out of the way of the camera, the status bar column and the fold, in step with the system.

- **It dodges only what is in the way.** A list row steps aside while it passes the camera and uses the full width everywhere else. A safe area would indent every row, all the time.
- **It moves with the system.** Values arrive on the UI thread, so your animation starts in the same frame as a rotation or a fold, even while JS is busy.
- **It costs nothing at rest.** Nothing runs while nothing moves.

## Install

```sh
npx expo install expo-dodge react-native-reanimated react-native-worklets
```

Then rebuild your app. The package has native code, so it needs a [development build](https://docs.expo.dev/develop/development-builds/introduction/) and does nothing in Expo Go.

You need Expo SDK 58 or later, Reanimated 4.7 or later and Worklets 0.13 or later. Reanimated and Worklets are only needed for imports from `expo-dodge/reanimated`.

## Quick start

A list that runs under the status bar, where each row steps aside as it passes the camera:

```tsx
import { useSideClearance } from 'expo-dodge/reanimated';
import { StyleSheet, Text } from 'react-native';
import Animated, {
  type SharedValue,
  useAnimatedRef,
  useAnimatedStyle,
  useDerivedValue,
  useScrollOffset,
} from 'react-native-reanimated';

const rowHeight = 56;
const padding = 16;
const names = Array.from({ length: 40 }, (_, index) => `Row ${index + 1}`);

export function List() {
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const scrollOffset = useScrollOffset(scrollRef);
  return (
    <Animated.ScrollView ref={scrollRef} contentInsetAdjustmentBehavior="never">
      {names.map((name, index) => (
        <Row key={name} name={name} y={index * rowHeight} scrollOffset={scrollOffset} />
      ))}
    </Animated.ScrollView>
  );
}

function Row({
  name,
  y,
  scrollOffset,
}: {
  name: string;
  y: number;
  scrollOffset: SharedValue<number>;
}) {
  // 1. Where the row is on screen right now.
  const top = useDerivedValue(() => y - scrollOffset.get());
  // 2. How much room it needs on each side.
  const { left, right } = useSideClearance(top, rowHeight, {
    inset: padding,
    fallback: 'safeArea',
  });
  // 3. Move each end in by that much.
  const startStyle = useAnimatedStyle(() => ({ transform: [{ translateX: left.get() }] }));
  const endStyle = useAnimatedStyle(() => ({ transform: [{ translateX: -right.get() }] }));

  return (
    <Animated.View style={styles.row}>
      <Animated.View style={startStyle}>
        <Text>{name}</Text>
      </Animated.View>
      <Animated.View style={endStyle}>
        <Text>9:41</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    height: rowHeight,
    paddingHorizontal: padding,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
```

Those three steps work for anything on screen: say where it is, get the room it needs, move it.

## Which one do I need?

| I want to…                                               | Use                                                                |
| -------------------------------------------------------- | ------------------------------------------------------------------ |
| Keep a row, toolbar or footer clear of what is beside it | [`useSideClearance`](#usesideclearancetop-height-options)          |
| Keep a bar at the top below the island                   | [`useTopClearance`](#usetopclearanceoptions)                       |
| Lay out two panes around the fold                        | [`useFold`](#usefold)                                              |
| Animate something else from the raw positions            | [`useAnimatedRegions` and `withSystemTiming`](#useanimatedregions) |
| Choose a layout from the positions, without animating    | [`useRegions`](#useregions)                                        |

## Recipes

### A toolbar on the keyboard

The same three steps, with `top` taken from the keyboard's height:

```tsx
const { height } = useWindowDimensions();
const top = useDerivedValue(() => height - keyboardHeight.get() - toolbarHeight);
const { left, right } = useSideClearance(top, toolbarHeight, { fallback: 'safeArea' });
```

[`example/demos/keyboard.tsx`](example/demos/keyboard.tsx) has a complete one, using `react-native-keyboard-controller`.

### A row on a screen with tabs

The iPhone Duo moves a native tab bar into the status bar column, below the clock. iOS doesn't report the tab bar as an occlusion, so say that there is one:

```tsx
const { left, right } = useSideClearance(top, rowHeight, { tabBar: true, fallback: 'safeArea' });
```

### A bar that can go all the way up

On an upright iPhone the island is in the middle, so moving a bar's ends in doesn't help. It has to stop below the island instead:

```tsx
const highest = useTopClearance({ fallback: 'safeArea' });
const top = useDerivedValue(() => Math.max(y.get(), highest.get()));
const { left, right } = useSideClearance(top, barHeight, { fallback: 'safeArea' });
```

### Two panes around the fold

```tsx
import { useFold } from 'expo-dodge';

const fold = useFold();
return (
  <View style={{ flex: 1, flexDirection: fold?.direction, gap: fold?.gap }}>
    <View style={{ flex: fold ? fold.first : 1 }}>{/* … */}</View>
    {fold ? <View style={{ flex: fold.second }}>{/* … */}</View> : null}
  </View>
);
```

Size the panes with `flex`, not `flexBasis` or `width`: React Native can keep a pane's old basis when the fold changes, which leaves the pane at the wrong size or 0 wide.

### Your own animation

```tsx
import { useAnimatedRegions, withSystemTiming } from 'expo-dodge/reanimated';

const regions = useAnimatedRegions();
const style = useAnimatedStyle(() => {
  const current = regions.get();
  return { transform: [{ translateX: withSystemTiming(current.safeArea.left, current) }] };
});
```

To use a spring instead, wrap a clearance: `useDerivedValue(() => withSpring(left.get()))`.

## API

### From `expo-dodge/reanimated`

These run on the UI thread. Use them for anything that moves.

#### `useSideClearance(top, height, options?)`

Returns `{ left, right }`, two shared values with the room a band of the screen needs on each side. `top` is a shared value with the band's top edge, measured from the top of the window.

| Option     | Default | What it does                                                                                                                                                                                                        |
| ---------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fallback` | none    | The room to keep where the camera isn't reported (see [Platforms](#platforms)): `'safeArea'`, or your own derived value of `{ left, right }`. Without it both sides stay 0 there.                                   |
| `inset`    | `0`     | Padding your content already has, taken off the result.                                                                                                                                                             |
| `lead`     | `32`    | How many points before contact the band starts to step aside, so it is clear when it arrives. With `0` it waits for contact, then moves over `duration`.                                                            |
| `tabBar`   | `false` | For content on a screen with a native tab bar: keeps clear of the iPhone Duo's status bar column at every height, since the tab bar sits in it. Leave it out where the tab bar is hidden or covered, as in a sheet. |
| `duration` | `220`   | Milliseconds a move takes with `lead: 0`. Moves the system makes, such as a rotation, always follow the system's timing.                                                                                            |

#### `useTopClearance(options?)`

Returns a derived value with how far down a full-width bar must start to clear an island in the middle, or 0 without one. `{ fallback: 'safeArea' }` uses the top safe area where the camera isn't reported.

#### `useAnimatedRegions()`

Returns a shared value with the live [`Regions`](#regions).

#### `withSystemTiming(toValue, regions)`

Animates to `toValue` along the system's own curve, from the moment the system started. Where there is no curve to follow it uses `withTiming` over `regions.duration`.

#### `addRegionsWorkletListener(worklet)`

Runs a worklet with the regions, once right away and again on every change. Call `remove()` on what it returns to stop.

```ts
const subscription = addRegionsWorkletListener((regions) => {
  'worklet';
  offset.set(regions.verticalBar === 'left' ? regions.safeArea.left : 0);
});
```

#### `sideClearance(regions, top, height, screenWidth, lead?, tabBar?)` and `topClearance(regions, screenWidth)`

The plain math behind the two hooks, as worklets that return numbers. `lead` is 0 here unless you pass it. They have no `fallback` or `inset`.

### From `expo-dodge`

These run on the JS thread. They are fine for choosing a layout, but too late for animation.

#### `useRegions()`

Returns the current [`Regions`](#regions) and re-renders when they change.

#### `useFold()`

Returns the fold as two panes, or `null` while nothing splits the screen, as when an iPhone Duo lies flat. Sizes are for a view that fills the window.

```ts
type Fold = {
  direction: 'row' | 'column'; // fits flexDirection
  gap: number; // room between the panes
  first: number; // width of the left pane, or height of the top one
  second: number; // width of the right pane, or height of the bottom one
};
```

#### `getRegions()`, `addRegionsListener(listener)`, `isAvailable()`, `emptyRegions`

The regions right now, a listener for changes, whether this build and OS can report the camera, and the value reported when there is no native module.

### `Regions`

Everything is in points (dp on Android, CSS pixels on web), measured from the top left of the window, also in right-to-left layouts.

```ts
type Regions = {
  occlusions: Region[]; // what hides your content: the camera, the status bar column
  divisions: Region[]; // what splits the screen: the fold
  verticalBar: 'left' | 'right' | null; // the side of the iPhone Duo's status bar column
  safeArea: { top: number; left: number; bottom: number; right: number };
  duration: number; // seconds until the system's animation of this change ends, 0 for none
  animation: {
    beginTime: number;
    duration: number;
    curve: [number, number, number, number];
  } | null;
};

type Region = {
  frame: { x: number; y: number; width: number; height: number };
  margins: { top: number; left: number; bottom: number; right: number }; // already part of frame
};
```

## Platforms

|               | iOS 27.1 and later        | Older iOS | Android                                 | Web                              |
| ------------- | ------------------------- | --------- | --------------------------------------- | -------------------------------- |
| `occlusions`  | Camera, status bar column | –         | Camera cutout, navigation bar on a side | –                                |
| `divisions`   | Fold                      | –         | Half-open fold or hinge                 | Fold, in browsers that report it |
| `verticalBar` | Yes                       | –         | –                                       | –                                |
| `safeArea`    | Yes                       | Yes       | Yes                                     | Yes, with `viewport-fit=cover`   |
| `duration`    | Yes                       | Yes       | System bar animations                   | –                                |
| `animation`   | Yes                       | Yes       | –                                       | –                                |

On iOS, everything in the first column also needs a build made with Xcode 27.1 or later. Without it, iOS 27.1 behaves like older iOS.

## Troubleshooting

**My content sits under the tab bar on an iPhone Duo.** Pass `{ tabBar: true }` to `useSideClearance`.

**The clearance is always 0.** The camera isn't reported on this device (`isAvailable()` is `false`). Pass `{ fallback: 'safeArea' }`.

**Nothing works in Expo Go.** The native code isn't there. Make a development build.

**Rows dodge too early or too late.** `top` must be the position in the window. Add the height of anything above the list, such as a header.

**My bar covers the clock.** The clock and the status icons along the top are not occlusions. Stay below `regions.get().safeArea.top` to clear them.

**"The regions listener must be a worklet".** Make `'worklet';` the first line of the function you pass.

**The safe area is 0 on web.** Add `viewport-fit=cover` to the page's viewport meta tag.

**The first web render differs from the server's.** Static rendering has no window, so it reports `emptyRegions`.

**Dodging stutters.** Animate `transform` and `opacity`, not `left`, `width` or `padding`, which lay the screen out again on every frame.

## More

- [Example app](example): six screens that dodge, each with a choice of motion.
- [How it works](docs/how-it-works.md)
- [Contributing and releasing](CONTRIBUTING.md)
- [Changelog](CHANGELOG.md)

## License

MIT
