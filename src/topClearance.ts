import type { Regions } from './ExpoDodge.types';

/**
 * How far down from the top edge full-width content must start to clear an island in the middle of
 * it, or 0 without one. An occlusion to one side doesn't count, since `sideClearance` makes room
 * for it. A worklet, for use in `useDerivedValue` or `useAnimatedStyle`.
 */
export function topClearance(regions: Regions, screenWidth: number): number {
  'worklet';
  const middle = screenWidth / 2;
  let top = 0;
  for (const { frame } of regions.occlusions) {
    const centered = frame.x < middle && frame.x + frame.width > middle;
    // An Android phone held upside down has its camera at the bottom, outside the top safe area.
    if (centered && frame.y < regions.safeArea.top) {
      top = Math.max(top, frame.y + frame.height);
    }
  }
  return top;
}
