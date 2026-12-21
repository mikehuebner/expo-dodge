import { type EventSubscription, installOnUIRuntime } from 'expo';
import { useEffect } from 'react';
import { type SharedValue, useSharedValue } from 'react-native-reanimated';
import { createSerializable, getUIRuntimeHolder, isWorkletFunction } from 'react-native-worklets';

import type { Regions, RegionsChangeEvent } from './ExpoDodge.types';
import ExpoDodge from './ExpoDodgeModule';
import { getRegions } from './index';

let isInstalledOnUIRuntime = false;

/**
 * Runs `worklet` on the UI thread with every region change, in the same frame UIKit makes it, and
 * once with the current regions right after subscribing. The JS thread is never involved, so it
 * keeps up while JS is busy. Throws when `worklet` is not a worklet.
 */
export function addRegionsWorkletListener(
  worklet: (event: RegionsChangeEvent) => void
): EventSubscription {
  // Checked before the platform, so a missing directive fails everywhere, not only on iOS.
  if (!isWorkletFunction(worklet)) {
    throw new Error(
      "The regions listener must be a worklet. Add the 'worklet' directive as its first statement."
    );
  }
  const native = ExpoDodge;
  if (!native) {
    return { remove() {} };
  }
  if (!isInstalledOnUIRuntime) {
    installOnUIRuntime(getUIRuntimeHolder());
    isInstalledOnUIRuntime = true;
  }
  const id = native.addWorkletListener(createSerializable(worklet));
  return { remove: () => native.removeWorkletListener(id) };
}

/**
 * Returns a shared value holding the live regions, updated on the UI thread. Read it in
 * `useAnimatedStyle` and animate `transform` or `opacity` from it, so dodging never triggers a
 * layout pass.
 * @example
 * ```tsx
 * const regions = useAnimatedRegions();
 * const style = useAnimatedStyle(() => ({
 *   transform: [{ translateX: regions.get().verticalBar === 'left' ? regions.get().safeArea.left : 0 }],
 * }));
 * ```
 */
export function useAnimatedRegions(): SharedValue<Regions> {
  const regions = useSharedValue(getRegions);
  useEffect(() => {
    const subscription = addRegionsWorkletListener((event) => {
      'worklet';
      regions.set(event);
    });
    return () => subscription.remove();
  }, [regions]);
  return regions;
}
