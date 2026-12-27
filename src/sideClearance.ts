import type { Regions } from './ExpoDodge.types';

/** How far content must keep in from each edge of the screen, in points. */
export type SideClearance = { left: number; right: number };

/**
 * How far a horizontal band of the screen, `top` to `top + height`, must keep in from each side to
 * clear the occlusions overlapping it. Only regions overlapping the band count, so a band below the
 * iPhone Duo's status column gets the full width. A region within `lead` points of the band counts in
 * part, more the closer it is. One across the middle of the screen, such as an upright iPhone's
 * island, is beside neither end, so it doesn't count: stay below it with `topClearance`. With
 * `tabBar` the iPhone Duo's status column counts at every height, since a native tab bar sits lower
 * in it and iOS doesn't report that. A worklet, for use in `useDerivedValue` or `useAnimatedStyle`.
 */
export function sideClearance(
  regions: Regions,
  top: number,
  height: number,
  screenWidth: number,
  lead = 0,
  tabBar = false
): SideClearance {
  'worklet';
  const { verticalBar, safeArea } = regions;
  let left = tabBar && verticalBar === 'left' ? safeArea.left : 0;
  let right = tabBar && verticalBar === 'right' ? safeArea.right : 0;
  const middle = screenWidth / 2;
  for (const { frame } of regions.occlusions) {
    if (frame.x < middle && frame.x + frame.width > middle) {
      continue;
    }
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
    if (frame.x < middle) {
      left = Math.max(left, (frame.x + frame.width) * share);
    } else {
      right = Math.max(right, (screenWidth - frame.x) * share);
    }
  }
  return { left, right };
}
