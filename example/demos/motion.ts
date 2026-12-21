import type { Regions } from 'expo-dodge';
import { useAnimatedRegions, useSideClearance } from 'expo-dodge/reanimated';
import { useWindowDimensions } from 'react-native';
import {
  type DerivedValue,
  type SharedValue,
  useAnimatedStyle,
  useDerivedValue,
  withSpring,
} from 'react-native-reanimated';

export const gutter = 16;

/** The ways to dodge. `lead` and `duration` go straight to `useSideClearance`. */
export const motions = {
  follow: { name: 'Follow', hint: 'Moves in step with your finger.', lead: 32, duration: 0 },
  ease: { name: 'Ease', hint: 'Waits for contact, then slides over.', lead: 0, duration: 220 },
  spring: { name: 'Spring', hint: 'Jumps aside and overshoots.', lead: 0, duration: 0 },
  scale: { name: 'Scale', hint: 'Shrinks into the room that is left.', lead: 32, duration: 0 },
  tuck: { name: 'Tuck', hint: 'Fades away instead of moving.', lead: 32, duration: 0 },
} as const;
export type Motion = keyof typeof motions;

export const spring = { stiffness: 260, damping: 14, mass: 1 };

/** How far a band moves before a tucked end has faded out completely, in points. */
const tuckDistance = 48;

/**
 * How far a band's left and right ends have to move in to clear what is beside it, past the gutter
 * they already keep. `spring` shows how to bring your own animation: wrap the library's value.
 */
export function useShift(top: SharedValue<number>, height: number, motion: Motion) {
  const { lead, duration } = motions[motion];
  const clearance = useSideClearance(top, height, { lead, duration });
  const regions = useAnimatedRegions();
  const { width } = useWindowDimensions();
  const centered = useDerivedValue(() => islandBottom(regions.get(), width) > 0);
  const left = useMotion(clearance.left, centered, motion);
  const right = useMotion(clearance.right, centered, motion);
  return { left, right };
}

/** The highest a band may go: `edge`, or just below an island in the middle of the top edge. */
export function useTopEdge(edge: number) {
  const regions = useAnimatedRegions();
  const { width } = useWindowDimensions();
  return useDerivedValue(() => Math.max(edge, islandBottom(regions.get(), width)));
}

/**
 * Where an occlusion in the middle of the screen's width ends, or 0 without one. It is beside
 * neither end of a band, so a band can't make room for it and has to stay below it.
 */
function islandBottom({ occlusions }: Regions, width: number) {
  'worklet';
  const island = occlusions.find(
    ({ frame }) => Math.abs(frame.x + frame.width / 2 - width / 2) < 1
  );
  return island ? island.frame.y + island.frame.height : 0;
}

function useMotion(
  clearance: SharedValue<number>,
  centered: DerivedValue<boolean>,
  motion: Motion
) {
  return useDerivedValue(() => {
    const shift = centered.get() ? 0 : Math.max(clearance.get() - gutter, 0);
    return motion === 'spring' ? withSpring(shift, spring) : shift;
  });
}

/** Styles for a full-width band and the content at its two ends, dodging the chosen way. */
export function useDodge(top: SharedValue<number>, height: number, motion: Motion) {
  const { left, right } = useShift(top, height, motion);
  const { width } = useWindowDimensions();
  const bandStyle = useAnimatedStyle(() => {
    if (motion !== 'scale') {
      return { transform: [{ translateX: 0 }, { scale: 1 }] };
    }
    const room = width - left.get() - right.get();
    return {
      transform: [{ translateX: (left.get() - right.get()) / 2 }, { scale: room / width }],
    };
  });
  const startStyle = useAnimatedStyle(() => sideStyle(left.get(), 1, motion));
  const endStyle = useAnimatedStyle(() => sideStyle(right.get(), -1, motion));
  return { bandStyle, startStyle, endStyle };
}

function sideStyle(shift: number, direction: 1 | -1, motion: Motion) {
  'worklet';
  if (motion === 'scale') {
    return { opacity: 1, transform: [{ translateX: 0 }, { scale: 1 }] };
  }
  if (motion === 'tuck') {
    const shown = 1 - Math.min(shift / tuckDistance, 1);
    return { opacity: shown, transform: [{ translateX: 0 }, { scale: 0.6 + 0.4 * shown }] };
  }
  return { opacity: 1, transform: [{ translateX: shift * direction }, { scale: 1 }] };
}
