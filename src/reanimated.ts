import { type EventSubscription, installOnUIRuntime } from 'expo';
import { useEffect } from 'react';
import { Platform, useWindowDimensions } from 'react-native';
import {
  type SharedValue,
  useAnimatedReaction,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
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
  // On web, worklets run on the JS thread and there is no UI runtime to install on.
  if (!isInstalledOnUIRuntime && Platform.OS !== 'web') {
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

/** How far content must keep in from each edge of the screen, in points. */
export type SideClearance = { left: number; right: number };

/**
 * How far a horizontal band of the screen, `top` to `top + height`, must keep in from each side to
 * clear the occlusions overlapping it, margins included. Only regions overlapping the band count,
 * so a band below the iPhone Duo's status column gets the full width. A worklet, for use in
 * `useDerivedValue` or `useAnimatedStyle`.
 */
export function sideClearance(
  regions: Regions,
  top: number,
  height: number,
  screenWidth: number
): SideClearance {
  'worklet';
  let left = 0;
  let right = 0;
  for (const { frame, margins } of regions.occlusions) {
    if (frame.y >= top + height || frame.y + frame.height <= top) {
      continue;
    }
    // Each region pushes from the side of the screen it is closer to.
    if (frame.x + frame.width / 2 < screenWidth / 2) {
      left = Math.max(left, frame.x + frame.width + margins.right);
    } else {
      right = Math.max(right, screenWidth - frame.x + margins.left);
    }
  }
  return { left, right };
}

export type SideClearanceOptions = {
  /**
   * How long a change caused by the band moving takes, in milliseconds, as when a scrolled row
   * slides up beside the status column. Changes the system makes, such as the rail moving on
   * rotation, follow UIKit's own timing instead. Defaults to 220.
   */
  duration?: number;
};

/**
 * The room a horizontal band needs on each side, live on the UI thread, as two shared values that
 * ease to each new clearance. `top` is the band's top edge in screen points, usually derived from a
 * scroll offset or the keyboard's height. The first value lands at once, and under Reduce Motion
 * every change does. Off iOS 27.1 and later, both stay 0.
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
  { duration = 220 }: SideClearanceOptions = {}
): { left: SharedValue<number>; right: SharedValue<number> } {
  const regions = useAnimatedRegions();
  const { width } = useWindowDimensions();
  const left = useSharedValue(0);
  const right = useSharedValue(0);
  useAnimatedReaction(
    () => {
      const current = regions.get();
      return { ...sideClearance(current, top.get(), height, width), regions: current };
    },
    // Compared field by field: the band can move every frame without the clearance changing, and
    // restarting the timing each frame would stall it.
    (next, previous) => {
      // A new regions value means the system moved something, so the change keeps UIKit's timing.
      // Otherwise the band moved, and the regions' duration belongs to an older change.
      const system = next.regions !== previous?.regions ? next.regions.duration * 1000 : 0;
      const move = (to: number) => {
        if (previous === null) {
          return to;
        }
        return withTiming(to, { duration: system > 0 ? system : duration });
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
