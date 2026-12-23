import { useEffect } from 'react';
import { type SharedValue, useSharedValue } from 'react-native-reanimated';

import type { Regions } from './ExpoDodge.types';
import { addRegionsWorkletListener } from './addRegionsWorkletListener';
import { getRegions } from './index';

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
