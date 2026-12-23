import { useWindowDimensions } from 'react-native';
import { type DerivedValue, useDerivedValue } from 'react-native-reanimated';

import { isAvailable } from './index';
import { topClearance } from './topClearance';
import { useAnimatedRegions } from './useAnimatedRegions';
import { withSystemTiming } from './withSystemTiming';

export type TopClearanceOptions = {
  /**
   * The room to keep where occlusions aren't reported (iOS before 27.1, builds without the iOS 27.1
   * SDK, web): the top safe area, which covers an island. Without it the result stays 0 there.
   */
  fallback?: 'safeArea';
};

/**
 * How far down from the top edge full-width content must start to clear an island in the middle of
 * it, live on the UI thread and moving with the system's own timing. 0 without one, as in landscape
 * or on the iPhone Duo, where `useSideClearance` makes the room instead. Where occlusions aren't
 * reported, it's `fallback`, or 0.
 * @example
 * ```tsx
 * const highest = useTopClearance({ fallback: 'safeArea' });
 * const top = useDerivedValue(() => Math.max(y.get(), highest.get()));
 * const { left, right } = useSideClearance(top, 52);
 * ```
 */
export function useTopClearance({ fallback }: TopClearanceOptions = {}): DerivedValue<number> {
  const regions = useAnimatedRegions();
  const keepsSafeArea = fallback === 'safeArea' && !isAvailable();
  const { width } = useWindowDimensions();
  return useDerivedValue(() => {
    const current = regions.get();
    const top = keepsSafeArea ? current.safeArea.top : topClearance(current, width);
    return withSystemTiming(top, current);
  });
}
