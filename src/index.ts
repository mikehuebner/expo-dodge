import type { EventSubscription } from 'expo';
import { useEffect, useState } from 'react';

import type { Regions, RegionsChangeEvent } from './ExpoDodge.types';
import ExpoDodge from './ExpoDodgeModule';
import { emptyRegions, sameRegions } from './regions';

export type {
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
export function addRegionsListener(
  listener: (event: RegionsChangeEvent) => void
): EventSubscription {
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
    // The regions can change between the first render and the subscription. Only re-render when
    // they did, since the native call returns a new object every time.
    const latest = getRegions();
    // oxlint-disable-next-line react/set-state-in-effect -- the native module is an external system
    setRegions((shown) => (sameRegions(shown, latest) ? shown : latest));
    const subscription = addRegionsListener(setRegions);
    return () => subscription.remove();
  }, []);
  return regions;
}
