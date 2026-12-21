import { isAvailable, type Region, type Regions, useRegions } from 'expo-dodge';
import { useAnimatedRegions, withSystemTiming } from 'expo-dodge/reanimated';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { type SharedValue, useAnimatedStyle } from 'react-native-reanimated';

import { gutter } from './motion';

// Enough slots for every region a current device reports; unused slots stay hidden.
const slots = [0, 1, 2, 3];

/** What the library reports, drawn over the app: occlusions red, divisions blue, safe area green. */
export function Outlines() {
  const regions = useAnimatedRegions();
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <SafeAreaOutline regions={regions} />
      {slots.map((index) => (
        <RegionBox key={`o${index}`} regions={regions} kind="occlusions" index={index} />
      ))}
      {slots.map((index) => (
        <RegionBox key={`d${index}`} regions={regions} kind="divisions" index={index} />
      ))}
    </View>
  );
}

/** The safe area, drawn as an outline that follows the rail as it moves. */
function SafeAreaOutline({ regions }: { regions: SharedValue<Regions> }) {
  const style = useAnimatedStyle(() => {
    const current = regions.get();
    const { safeArea } = current;
    return {
      top: withSystemTiming(safeArea.top, current),
      left: withSystemTiming(safeArea.left, current),
      bottom: withSystemTiming(safeArea.bottom, current),
      right: withSystemTiming(safeArea.right, current),
    };
  });
  return <Animated.View style={[styles.safeArea, style]} />;
}

/**
 * One reserved region, drawn where the system says it is. As a debug overlay it animates its frame
 * directly; real UI should move with `transform` instead, as the demos do.
 */
function RegionBox({
  regions,
  kind,
  index,
}: {
  regions: SharedValue<Regions>;
  kind: 'occlusions' | 'divisions';
  index: number;
}) {
  const style = useAnimatedStyle(() => {
    const region: Region | undefined = regions.get()[kind][index];
    if (!region) {
      return { opacity: 0 };
    }
    return {
      opacity: 1,
      left: region.frame.x,
      top: region.frame.y,
      width: region.frame.width,
      height: region.frame.height,
    };
  });
  return (
    <Animated.View
      style={[styles.region, kind === 'occlusions' ? styles.occlusion : styles.division, style]}
    />
  );
}

/** The raw values on the JS thread, re-rendered on every change. */
export function Values() {
  const regions = useRegions();
  return (
    <View style={styles.values}>
      <Text style={styles.heading}>
        {isAvailable() ? 'Reported right now' : 'Reserved regions unavailable (needs iOS 27.1)'}
      </Text>
      <Text style={styles.mono}>{format(regions)}</Text>
    </View>
  );
}

function rect({ frame }: Region): string {
  return `${Math.round(frame.x)},${Math.round(frame.y)} ${Math.round(frame.width)}×${Math.round(frame.height)}`;
}

function format(regions: Regions): string {
  const { top, left, bottom, right } = regions.safeArea;
  return [
    `vertical bar: ${regions.verticalBar ?? 'none'}`,
    `safe area: ${top} ${left} ${bottom} ${right}`,
    `occlusions: ${regions.occlusions.map(rect).join(' | ') || 'none'}`,
    `divisions: ${regions.divisions.map(rect).join(' | ') || 'none'}`,
    `duration: ${regions.duration.toFixed(2)}s`,
  ].join('\n');
}

const styles = StyleSheet.create({
  safeArea: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: '#34c759',
    borderStyle: 'dashed',
  },
  region: {
    position: 'absolute',
    borderWidth: 2,
  },
  occlusion: {
    backgroundColor: 'rgba(255, 59, 48, 0.3)',
    borderColor: '#ff3b30',
  },
  division: {
    backgroundColor: 'rgba(0, 122, 255, 0.3)',
    borderColor: '#007aff',
  },
  values: {
    margin: gutter,
    padding: 12,
    gap: 6,
    borderRadius: 16,
    backgroundColor: '#fff',
  },
  heading: {
    fontWeight: '600',
    color: '#1c1c1e',
  },
  mono: {
    fontFamily: 'Menlo',
    fontSize: 12,
    color: '#1c1c1e',
  },
});
