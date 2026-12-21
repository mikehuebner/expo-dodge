import { type EventSubscription, installOnUIRuntime } from 'expo';
import { useEffect } from 'react';
import { Platform, useWindowDimensions } from 'react-native';
import {
  type AnimationObject,
  type DerivedValue,
  defineAnimation,
  Easing,
  type SharedValue,
  useAnimatedReaction,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { createSerializable, getUIRuntimeHolder, isWorkletFunction } from 'react-native-worklets';

import type { Regions, RegionsChangeEvent } from './ExpoDodge.types';
import ExpoDodge from './ExpoDodgeModule';
import { getRegions, isAvailable } from './index';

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

type SystemTimingAnimation = AnimationObject<number> & {
  /** The system animation's start, in milliseconds on the frame clock. */
  beginTime: number;
  startValue: number;
  toValue: number;
  current: number;
};

/**
 * Animates a shared value to `toValue` in step with the system change behind `regions`, along
 * UIKit's own curve and from the moment UIKit started it. UIKit often starts moving a frame or
 * more before the change is reported, so the value catches up at once instead of trailing. When
 * the regions carry no animation, it falls back to `withTiming` over their `duration`, so a change
 * without one lands at once. A worklet.
 * @example
 * ```tsx
 * const regions = useAnimatedRegions();
 * const style = useAnimatedStyle(() => ({
 *   transform: [{ translateX: withSystemTiming(regions.get().safeArea.left, regions.get()) }],
 * }));
 * ```
 */
export function withSystemTiming(toValue: number, regions: Regions): number {
  'worklet';
  const { animation } = regions;
  if (animation === null) {
    return withTiming(toValue, { duration: regions.duration * 1000 });
  }
  const begin = animation.beginTime * 1000;
  const length = animation.duration * 1000;
  const [x1, y1, x2, y2] = animation.curve;
  const system = defineAnimation<SystemTimingAnimation>(toValue, () => {
    'worklet';
    const ease = Easing.bezierFn(x1, y1, x2, y2);
    return {
      type: 'systemTiming',
      beginTime: begin,
      startValue: toValue,
      toValue,
      current: toValue,
      onStart(
        next: SystemTimingAnimation,
        value: number,
        _now: number,
        // Reanimated passes undefined, not null, when nothing ran before.
        previous: AnimationObject | null | undefined
      ) {
        // A later report during the same system animation retargets it on the same timeline, so
        // the value stays on UIKit's curve instead of restarting it.
        const kept =
          previous != null && previous.type === 'systemTiming' && previous.beginTime === begin
            ? previous.startValue
            : undefined;
        next.startValue = typeof kept === 'number' ? kept : value;
        next.current = value;
      },
      onFrame(state: SystemTimingAnimation, now: number) {
        const progress = length > 0 ? Math.min(Math.max((now - begin) / length, 0), 1) : 1;
        state.current = state.startValue + (state.toValue - state.startValue) * ease(progress);
        return progress === 1;
      },
    };
  });
  // Reanimated types an animation as the value it ends on, so it can be set on a shared value.
  return system as unknown as number;
}

/** How far content must keep in from each edge of the screen, in points. */
export type SideClearance = { left: number; right: number };

/**
 * How far a horizontal band of the screen, `top` to `top + height`, must keep in from each side to
 * clear the occlusions overlapping it, margins included. Only regions overlapping the band count,
 * so a band below the iPhone Duo's status column gets the full width. A region within `lead` points
 * of the band counts in part, more the closer it is. A worklet, for use in
 * `useDerivedValue` or `useAnimatedStyle`.
 */
export function sideClearance(
  regions: Regions,
  top: number,
  height: number,
  screenWidth: number,
  lead = 0
): SideClearance {
  'worklet';
  let left = 0;
  let right = 0;
  for (const { frame, margins } of regions.occlusions) {
    // Points between the band and the region, 0 once they overlap.
    const gap = Math.max(frame.y - (top + height), top - (frame.y + frame.height), 0);
    const overlaps = frame.y < top + height && frame.y + frame.height > top;
    if (!overlaps && gap >= lead) {
      continue;
    }
    // Within `lead` the push grows with the band's approach, so a scrolled row is already clear
    // when it reaches the region and moves exactly as far as the finger does.
    const approach = overlaps ? 1 : 1 - gap / lead;
    const share = approach * approach * (3 - 2 * approach);
    // Each region pushes from the side of the screen it is closer to.
    if (frame.x + frame.width / 2 < screenWidth / 2) {
      left = Math.max(left, (frame.x + frame.width + margins.right) * share);
    } else {
      right = Math.max(right, (screenWidth - frame.x + margins.left) * share);
    }
  }
  return { left, right };
}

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
   * The room to keep where occlusions aren't reported (iOS before 27.1, builds without the iOS 27.1
   * SDK, web), followed as it changes. Without it both sides stay 0 there.
   */
  fallback?: DerivedValue<SideClearance>;
};

/**
 * The room a horizontal band needs on each side, live on the UI thread, as two shared values. As the
 * band comes within `lead` points of a region it steps aside in step with its position, so it is
 * clear on arrival. `top` is the band's top edge in screen points, usually derived from a scroll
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
  { duration = 220, lead = 32, fallback }: SideClearanceOptions = {}
): { left: SharedValue<number>; right: SharedValue<number> } {
  const regions = useAnimatedRegions();
  const available = isAvailable();
  const { width } = useWindowDimensions();
  const left = useSharedValue(0);
  const right = useSharedValue(0);
  useAnimatedReaction(
    () => {
      const current = regions.get();
      if (!available) {
        return { ...(fallback ? fallback.get() : { left: 0, right: 0 }), regions: current };
      }
      return { ...sideClearance(current, top.get(), height, width, lead), regions: current };
    },
    // Compared field by field: the band can move every frame without the clearance changing, and
    // restarting the timing each frame would stall it.
    (next, previous) => {
      // A new regions value means the system moved something, so the change keeps UIKit's timing.
      // Otherwise the band moved, and the regions' duration belongs to an older change.
      const system = next.regions !== previous?.regions && next.regions.duration > 0;
      const move = (to: number) => {
        // A fallback is the caller's own value, animated or not as they choose.
        if (previous === null || !available) {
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
