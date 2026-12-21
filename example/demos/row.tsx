import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { type SharedValue, useDerivedValue } from 'react-native-reanimated';

import { gutter, type Motion, useDodge } from './motion';

export const rowHeight = 64;

/**
 * A full-width row that keeps `start` and `end` near the edges and only dodges while it passes the
 * camera or the status column. `y` is the row's place in the scrolled content and `offset` how far
 * that content has scrolled, so `y - offset` is its top on screen.
 */
export function DodgingRow({
  offset,
  y,
  motion,
  start,
  end,
}: {
  offset: SharedValue<number>;
  y: number;
  motion: Motion;
  start: ReactNode;
  end: ReactNode;
}) {
  const top = useDerivedValue(() => y - offset.get());
  const { bandStyle, startStyle, endStyle } = useDodge(top, rowHeight, motion);
  return (
    <Animated.View style={[styles.row, bandStyle]}>
      <Animated.View style={[styles.start, startStyle]}>{start}</Animated.View>
      <Animated.View style={endStyle}>{end}</Animated.View>
    </Animated.View>
  );
}

/** A badge with a title and a line below it, the start of most rows. */
export function Label({
  badge,
  color,
  title,
  detail,
}: {
  badge: string;
  color: string;
  title: string;
  detail: string;
}) {
  return (
    <View style={styles.label}>
      <View style={[styles.badge, { backgroundColor: color }]}>
        <Text style={styles.badgeText}>{badge}</Text>
      </View>
      <View style={styles.lines}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.detail} numberOfLines={1}>
          {detail}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    height: rowHeight,
    paddingHorizontal: gutter,
    flexDirection: 'row',
    alignItems: 'center',
  },
  start: {
    flex: 1,
    // Room for either end to step into without running over the text.
    marginRight: 80,
  },
  label: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  badge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  lines: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1c1c1e',
  },
  detail: {
    fontSize: 14,
    color: '#6c6c70',
  },
});
