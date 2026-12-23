import { useTopClearance } from 'expo-dodge/reanimated';
import { useMemo } from 'react';
import { PanResponder, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  clamp,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { gutter, type Motion, useShift } from './motion';

const tileWidth = 176;
const tileHeight = 108;
/** Keeps the tile above the motion picker. */
const bottomEdge = 170;

/**
 * A picture-in-picture tile to drag anywhere. It settles against the nearest side, and sliding it up
 * along the edge takes it around the status column instead of under it.
 */
export function TileDemo({ motion }: { motion: Motion }) {
  const { width, height } = useWindowDimensions();
  const travel = width - gutter * 2 - tileWidth;
  const lowest = Math.max(height - bottomEdge - tileHeight, gutter);
  // Where it is between the left side (0) and the right (1), so it stays docked on rotation.
  const across = useSharedValue(1);
  const down = useSharedValue(260);
  const highest = useTopClearance({ fallback: 'safeArea' });
  const top = useDerivedValue(() => clamp(down.get(), Math.max(highest.get(), gutter), lowest));
  const { left, right } = useShift(top, tileHeight, motion);
  const x = useDerivedValue(() =>
    clamp(gutter + across.get() * travel, gutter + left.get(), gutter + travel - right.get())
  );
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: top.get() }],
  }));

  // shortcut: PanResponder drags on the JS thread, use react-native-gesture-handler in a real app.
  const pan = useMemo(() => {
    let startX = 0;
    let startTop = 0;
    const settle = (_: unknown, { dx }: { dx: number }) => {
      across.set(withSpring(startX + dx + tileWidth / 2 > width / 2 ? 1 : 0));
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        startX = x.get();
        startTop = top.get();
      },
      onPanResponderMove: (_, { dx, dy }) => {
        across.set((startX + dx - gutter) / travel);
        down.set(startTop + dy);
      },
      onPanResponderRelease: settle,
      onPanResponderTerminate: settle,
    });
  }, [across, down, top, travel, width, x]);

  return (
    <View style={styles.screen}>
      <Animated.View style={[styles.tile, style]} {...pan.panHandlers}>
        <Text style={styles.live}>LIVE</Text>
        <Text style={styles.title}>Drag me up the side</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#e8e6f5',
  },
  tile: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: tileWidth,
    height: tileHeight,
    padding: 12,
    justifyContent: 'space-between',
    borderRadius: 20,
    borderCurve: 'continuous',
    backgroundColor: '#2c2350',
    experimental_backgroundImage: 'linear-gradient(135deg, #7d5cff, #2c2350)',
    boxShadow: '0 8px 24px rgba(44, 35, 80, 0.35)',
  },
  live: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    overflow: 'hidden',
    fontSize: 11,
    fontWeight: '700',
    color: '#fff',
    backgroundColor: '#d70015',
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
  },
});
