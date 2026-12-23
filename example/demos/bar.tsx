import { useTopClearance } from 'expo-dodge/reanimated';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { gutter, type Motion, useShift } from './motion';

const barHeight = 52;
/** Keeps the bar above the motion picker while it is at the bottom. */
const bottomEdge = 220;
const lines = ['100%', '92%', '97%', '60%'] as const;

/**
 * A browser's address bar that a tap sends between the bottom and the top. It is as wide as the
 * screen allows wherever it is, so it narrows as it rises beside the status column. Leave it at the
 * top and rotate: it then moves with UIKit's own timing.
 */
export function BarDemo({ motion }: { motion: Motion }) {
  const { height } = useWindowDimensions();
  const [atTop, setAtTop] = useState(false);
  const raised = useSharedValue(0);
  const highest = useTopClearance({ fallback: 'safeArea' });
  const top = useDerivedValue(() => {
    const bottom = height - bottomEdge - barHeight;
    return bottom + (Math.max(highest.get(), 24) - bottom) * raised.get();
  });
  const { left, right } = useShift(top, barHeight, motion);

  const barStyle = useAnimatedStyle(() => ({ transform: [{ translateY: top.get() }] }));
  const startStyle = useAnimatedStyle(() => ({ transform: [{ translateX: left.get() }] }));
  const endStyle = useAnimatedStyle(() => ({ transform: [{ translateX: -right.get() }] }));
  const middleStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (left.get() - right.get()) / 2 }],
  }));

  const toggle = () => {
    raised.set(withTiming(atTop ? 0 : 1, { duration: 600 }));
    setAtTop(!atTop);
  };

  return (
    <View style={styles.screen}>
      <View style={styles.page}>
        <Text style={styles.heading}>A bar that uses all the room it has</Text>
        {lines.map((width) => (
          <View key={width} style={[styles.line, { width }]} />
        ))}
      </View>
      <Animated.View style={[styles.bar, barStyle]}>
        <Pressable
          style={styles.press}
          accessibilityRole="button"
          accessibilityLabel={atTop ? 'Move the bar to the bottom' : 'Move the bar to the top'}
          onPress={toggle}>
          {/* Two overlapping halves slide over each other, so the ends stay round at any width. */}
          <Animated.View style={[styles.half, styles.startHalf, startStyle]} />
          <Animated.View style={[styles.half, styles.endHalf, endStyle]} />
          <Animated.Text style={[styles.icon, startStyle]}>‹</Animated.Text>
          <Animated.Text style={[styles.address, middleStyle]}>expo.dev</Animated.Text>
          <Animated.Text style={[styles.icon, endStyle]}>{atTop ? '↓' : '↑'}</Animated.Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#fff',
  },
  page: {
    marginTop: 190,
    paddingHorizontal: 24,
    gap: 14,
  },
  heading: {
    fontSize: 26,
    fontWeight: '700',
    color: '#1c1c1e',
  },
  line: {
    height: 12,
    borderRadius: 6,
    backgroundColor: '#e5e5ea',
  },
  bar: {
    position: 'absolute',
    top: 0,
    left: gutter,
    right: gutter,
    height: barHeight,
  },
  press: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  half: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: '75%',
    borderRadius: barHeight / 2,
    backgroundColor: '#1c1c1e',
  },
  startHalf: {
    left: 0,
  },
  endHalf: {
    right: 0,
  },
  icon: {
    width: barHeight,
    textAlign: 'center',
    fontSize: 22,
    color: '#fff',
  },
  address: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
});
