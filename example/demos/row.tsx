import { useSideClearance } from 'expo-dodge/reanimated';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useDerivedValue,
} from 'react-native-reanimated';

export const gutter = 16;
export const rowHeight = 56;

/**
 * A full-width row that keeps `start` and `end` near the edges and only steps them aside while it
 * passes the camera or the status column. `y` is the row's place in the scrolled content and
 * `offset` how far that content has scrolled, so `y - offset` is its top on screen.
 */
export function DodgingRow({
  offset,
  y,
  lead,
  start,
  end,
  shaded = false,
}: {
  offset: SharedValue<number>;
  y: number;
  lead: number;
  start: ReactNode;
  end: ReactNode;
  shaded?: boolean;
}) {
  const top = useDerivedValue(() => y - offset.get());
  const { startStyle, endStyle } = useSideShift(top, rowHeight, lead);
  return (
    <View style={[styles.row, shaded && styles.shaded]}>
      <Animated.View style={startStyle}>{start}</Animated.View>
      <Animated.View style={endStyle}>{end}</Animated.View>
    </View>
  );
}

/**
 * Styles that step a band's start and end aside while it is beside the camera or the status
 * column. The band already keeps a gutter from each edge, so it only moves for what's left over.
 */
export function useSideShift(top: SharedValue<number>, height: number, lead: number) {
  const { left, right } = useSideClearance(top, height, { lead });
  const startStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: Math.max(left.get() - gutter, 0) }],
  }));
  const endStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -Math.max(right.get() - gutter, 0) }],
  }));
  return { startStyle, endStyle };
}

export function Chip({ label }: { label: string }) {
  return (
    <View style={styles.chip}>
      <Text style={styles.chipText}>{label}</Text>
    </View>
  );
}

export function Dots() {
  return (
    <View style={styles.dots}>
      <View style={styles.dot} />
      <View style={styles.dot} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    height: rowHeight,
    paddingHorizontal: gutter,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  shaded: {
    backgroundColor: 'rgba(0, 0, 0, 0.04)',
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#1c1c1e',
  },
  chipText: {
    color: '#fff',
    fontWeight: '600',
  },
  dots: {
    flexDirection: 'row',
    gap: 8,
  },
  dot: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1c1c1e',
  },
});
