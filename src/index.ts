import type { EventSubscription } from 'expo';
import { useEffect, useState } from 'react';

import type { Regions, RegionsChangeEvent } from './ExpoDodge.types';
import ExpoDodge from './ExpoDodgeModule';

export type { Insets, Rect, Region, Regions, RegionsChangeEvent } from './ExpoDodge.types';

/** What platforms without reserved regions report: nothing reserved and no safe area. */
export const emptyRegions: Regions = {
  occlusions: [],
  divisions: [],
  verticalBar: null,
  safeArea: { top: 0, left: 0, bottom: 0, right: 0 },
  duration: 0,
};

/**
 * Whether this build and OS can report reserved regions: iOS 27.1 or later, built with the iOS
 * 27.1 SDK. It does not mean the device has any. Always `false` on Android and web.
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

function sameRegions(a: Regions, b: Regions): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
