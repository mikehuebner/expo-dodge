import type { EventSubscription } from 'expo';
import { useEffect, useState } from 'react';
import { useWindowDimensions } from 'react-native';

import type { Fold, Regions } from './ExpoDodge.types';
import ExpoDodge from './ExpoDodgeModule';
import { emptyRegions, foldIn, sameRegions } from './regions';

export type {
  Fold,
  Insets,
  Rect,
  Region,
  Regions,
  RegionsAnimation,
  RegionsChangeEvent,
} from './ExpoDodge.types';
export { emptyRegions } from './regions';

/**
 * Whether this build and OS can report occlusions: iOS 27.1 or later built with the iOS 27.1 SDK,
 * or Android. It does not mean the device has any. `false` on web, which reports only the safe
 * area and the fold.
 */
export function isAvailable(): boolean {
  return ExpoDodge?.isAvailable ?? false;
}

/** Returns the current regions synchronously. The native module caches them, so this is cheap. */
export function getRegions(): Regions {
  return ExpoDodge?.getRegions() ?? emptyRegions;
}

/**
 * Calls `listener` on the JS thread whenever the regions change. For animation, use
 * `addRegionsWorkletListener` or `useAnimatedRegions` from `expo-dodge/reanimated`, which skip
 * the JS thread.
 */
export function addRegionsListener(listener: (regions: Regions) => void): EventSubscription {
  if (!ExpoDodge) {
    return { remove() {} };
  }
  return ExpoDodge.addListener('change', listener);
}

/**
 * Returns the current regions and re-renders when they change. Fine for choosing a layout; for
 * anything that moves with the regions, use `useAnimatedRegions` from `expo-dodge/reanimated`.
 */
export function useRegions(): Regions {
  const [regions, setRegions] = useState(getRegions);
  useEffect(() => {
    const subscription = addRegionsListener(setRegions);
    // The regions can change between the first render and the subscription, so read them once more
    // after subscribing. Only re-render when they did, since the native call returns a new object
    // every time.
    const latest = getRegions();
    // oxlint-disable-next-line react/set-state-in-effect -- the native module is an external system
    setRegions((shown) => (sameRegions(shown, latest) ? shown : latest));
    return () => subscription.remove();
  }, []);
  return regions;
}

/**
 * The fold as two panes to lay out, or `null` while nothing splits the screen, as when an iPhone Duo
 * lies flat. Re-renders when it changes. Sizes are for a view that fills the window.
 *
 * Size the panes with `flex`, not `flexBasis` or `width`: React Native can keep a pane's old basis
 * when the fold changes, which leaves the pane at the wrong size or 0 wide.
 * @example
 * ```tsx
 * const fold = useFold();
 * return (
 *   <View style={{ flex: 1, flexDirection: fold?.direction, gap: fold?.gap }}>
 *     <View style={{ flex: fold ? fold.first : 1 }} />
 *     {fold ? <View style={{ flex: fold.second }} /> : null}
 *   </View>
 * );
 * ```
 */
export function useFold(): Fold | null {
  const regions = useRegions();
  const { width, height } = useWindowDimensions();
  return foldIn(regions, width, height);
}
