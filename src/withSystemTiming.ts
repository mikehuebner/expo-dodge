import { type AnimationObject, defineAnimation, Easing, withTiming } from 'react-native-reanimated';

import type { Regions } from './ExpoDodge.types';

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
