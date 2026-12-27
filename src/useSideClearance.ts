import { useWindowDimensions } from 'react-native';
import {
  type DerivedValue,
  type SharedValue,
  useAnimatedReaction,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { isAvailable } from './index';
import { type SideClearance, sideClearance } from './sideClearance';
import { useAnimatedRegions } from './useAnimatedRegions';
import { withSystemTiming } from './withSystemTiming';

export type SideClearanceOptions = {
  /**
   * With `lead: 0`, how long a change caused by the band moving takes, in milliseconds, as when a
   * scrolled row slides up beside the status column. Changes the system makes, such as the rail
   * moving on rotation, follow UIKit's own timing instead. Defaults to 220.
   */
  duration?: number;
  /**
   * How many points before reaching a region the band starts stepping aside, in step with its
   * position, so it is clear on arrival. 0 steps aside only on overlap, over `duration`.
   * Defaults to 32.
   */
  lead?: number;
  /**
   * Padding the content already keeps from each side, in points, taken off the result so it only
   * moves the rest of the way. Defaults to 0.
   */
  inset?: number;
  /**
   * Set it for content on a screen with a native tab bar. The iPhone Duo moves the tab bar into the
   * status column, below the clock, and iOS doesn't report it, so the band keeps clear of the
   * column at every height. Leave it out where the tab bar is hidden or covered, as in a sheet. Defaults to false.
   */
  tabBar?: boolean;
  /**
   * The room to keep where occlusions aren't reported (iOS before 27.1, builds without the iOS 27.1
   * SDK, web): the safe area's sides, which cover the camera at every height, or your own value,
   * followed as it changes. Without it both sides stay 0 there.
   */
  fallback?: 'safeArea' | DerivedValue<SideClearance>;
};

/**
 * The room a horizontal band needs on each side, live on the UI thread, as two shared values. As the
 * band comes within `lead` points of a region it steps aside in step with its position, so it is
 * clear on arrival. A band that reaches the top edge also needs `useTopClearance`, for an island in
 * the middle. `top` is the band's top edge in screen points, usually derived from a scroll
 * offset or the keyboard's height. The first value lands at once, and under Reduce Motion
 * every change does. Where occlusions aren't reported, it's `fallback`, or 0.
 * @example
 * ```tsx
 * const top = useDerivedValue(() => rowY - scrollOffset.get());
 * const { left, right } = useSideClearance(top, 44);
 * const style = useAnimatedStyle(() => ({ transform: [{ translateX: left.get() }] }));
 * ```
 */
export function useSideClearance(
  top: SharedValue<number>,
  height: number,
  { duration = 220, lead = 32, inset = 0, tabBar = false, fallback }: SideClearanceOptions = {}
): { left: SharedValue<number>; right: SharedValue<number> } {
  const regions = useAnimatedRegions();
  const available = isAvailable();
  const { width } = useWindowDimensions();
  const left = useSharedValue(0);
  const right = useSharedValue(0);
  useAnimatedReaction(
    () => {
      const current = regions.get();
      let room: SideClearance = { left: 0, right: 0 };
      if (available) {
        room = sideClearance(current, top.get(), height, width, lead, tabBar);
      } else if (fallback === 'safeArea') {
        room = current.safeArea;
      } else if (fallback) {
        room = fallback.get();
      }
      return {
        left: Math.max(room.left - inset, 0),
        right: Math.max(room.right - inset, 0),
        regions: current,
        width,
      };
    },
    // Compared field by field: the band can move every frame without the clearance changing, and
    // restarting the timing each frame would stall it.
    (next, previous) => {
      // A new regions value means the system moved something, so the change keeps UIKit's timing.
      // The new width comes from JS a little after the regions, so it still belongs to that change.
      // Otherwise the band moved, and the regions' duration belongs to an older change.
      const system =
        next.regions.duration > 0 &&
        (next.regions !== previous?.regions || next.width !== previous.width);
      const move = (to: number) => {
        // A fallback value is the caller's own, animated or not as they choose.
        if (previous === null || (!available && fallback !== 'safeArea')) {
          return to;
        }
        if (system) {
          return withSystemTiming(to, next.regions);
        }
        // With a lead the clearance already eases with the band's position, so it tracks it. That
        // also means scrolling during a rotation drops the system animation and follows the band.
        return lead > 0 ? to : withTiming(to, { duration });
      };
      if (next.left !== previous?.left) {
        left.set(move(next.left));
      }
      if (next.right !== previous?.right) {
        right.set(move(next.right));
      }
    }
  );
  return { left, right };
}
