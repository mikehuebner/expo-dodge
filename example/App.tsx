import { isAvailable, useRegions, type Region, type Regions } from 'expo-dodge';
import { useAnimatedRegions, useSideClearance } from 'expo-dodge/reanimated';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  type SharedValue,
  useAnimatedRef,
  useAnimatedStyle,
  useDerivedValue,
  useScrollOffset,
  withTiming,
} from 'react-native-reanimated';

// Enough slots for every region a current device reports; unused slots stay hidden.
const slots = [0, 1, 2, 3];
const gutter = 16;
const barHeight = 44;
const rowHeight = 56;
const rows = Array.from({ length: 40 }, (_, index) => index);

export default function App() {
  const regions = useAnimatedRegions();
  const [showDetails, setShowDetails] = useState(true);
  const [demo, setDemo] = useState<'bars' | 'scroll'>('bars');

  return (
    <View style={styles.screen}>
      <StatusBar style="auto" />
      {demo === 'scroll' ? <ScrollDemo /> : null}
      <SafeAreaOutline regions={regions} />
      {slots.map((index) => (
        <RegionBox key={`o${index}`} regions={regions} kind="occlusions" index={index} />
      ))}
      {slots.map((index) => (
        <RegionBox key={`d${index}`} regions={regions} kind="divisions" index={index} />
      ))}
      {demo === 'bars' ? (
        <>
          <DodgingBar regions={regions} y={36} label="Beside the status bar" />
          <DodgingBar regions={regions} y={200} label="Below it" />
          <Pressable style={styles.details} onPress={() => setShowDetails((shown) => !shown)}>
            {showDetails ? <Details /> : <Text style={styles.label}>Show values</Text>}
          </Pressable>
        </>
      ) : null}
      <Pressable
        style={styles.switch}
        onPress={() => setDemo((shown) => (shown === 'bars' ? 'scroll' : 'bars'))}>
        <Text style={styles.switchText}>{demo === 'bars' ? 'Scrolling demo' : 'Bars demo'}</Text>
      </Pressable>
    </View>
  );
}

/** The safe area, drawn as an outline that follows the rail as it moves. */
function SafeAreaOutline({ regions }: { regions: SharedValue<Regions> }) {
  const style = useAnimatedStyle(() => {
    const { safeArea, duration } = regions.get();
    const timing = { duration: duration * 1000 };
    return {
      top: withTiming(safeArea.top, timing),
      left: withTiming(safeArea.left, timing),
      bottom: withTiming(safeArea.bottom, timing),
      right: withTiming(safeArea.right, timing),
    };
  });
  return <Animated.View pointerEvents="none" style={[styles.safeArea, style]} />;
}

/**
 * One reserved region, drawn where the system says it is. As a debug overlay it animates its frame
 * directly; real UI should move with `transform` instead, as the bar below does.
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
      pointerEvents="none"
      style={[styles.region, kind === 'occlusions' ? styles.occlusion : styles.division, style]}
    />
  );
}

/**
 * A bar at a fixed height that grows as wide as the screen allows there: it steps around only the
 * regions that overlap its own height, so it runs full width once it is below the status column.
 * It animates `transform` only, so dodging never costs a layout pass, and moves with UIKit's timing.
 */
function DodgingBar({
  regions,
  y,
  label,
}: {
  regions: SharedValue<Regions>;
  y: number;
  label: string;
}) {
  const { width } = useWindowDimensions();
  const barWidth = width - gutter * 2;

  const clearance = useDerivedValue(() => {
    let left = gutter;
    let right = width - gutter;
    for (const { frame, margins } of regions.get().occlusions) {
      const overlaps = frame.y < y + barHeight && frame.y + frame.height > y;
      if (!overlaps) {
        continue;
      }
      // Push away from whichever side of the screen the region is closer to.
      if (frame.x + frame.width / 2 < width / 2) {
        left = Math.max(left, frame.x + frame.width + margins.right + gutter / 2);
      } else {
        right = Math.min(right, frame.x - margins.left - gutter / 2);
      }
    }
    return { left, right };
  });

  const timing = useDerivedValue(() => ({ duration: regions.get().duration * 1000 }));

  // Scaling instead of setting a width keeps the stretch off the layout pass.
  const pillStyle = useAnimatedStyle(() => {
    const { left, right } = clearance.get();
    const room = Math.max(right - left, 0);
    return {
      transform: [
        { translateX: withTiming(left - gutter - (barWidth - room) / 2, timing.get()) },
        { scaleX: withTiming(room / barWidth, timing.get()) },
      ],
    };
  });
  // Moved rather than scaled, so the text never stretches with the pill.
  const labelStyle = useAnimatedStyle(() => {
    const { left, right } = clearance.get();
    return {
      transform: [{ translateX: withTiming((left + right - width) / 2, timing.get()) }],
    };
  });

  return (
    <View pointerEvents="none" style={[styles.bar, { top: y, width: barWidth }]}>
      <Animated.View style={[styles.pill, pillStyle]} />
      <Animated.Text style={[styles.barText, labelStyle]}>{label}</Animated.Text>
    </View>
  );
}

/**
 * A list running under the status bar. Each row keeps its label and buttons near the edges and only
 * steps them aside while it scrolls past the camera or the status column, using `useSideClearance`.
 */
function ScrollDemo() {
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const offset = useScrollOffset(scrollRef);
  return (
    <Animated.ScrollView
      ref={scrollRef}
      // Rows start at the very top so they scroll right through the regions.
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={styles.list}>
      {rows.map((index) => (
        <DodgingRow key={index} offset={offset} index={index} />
      ))}
    </Animated.ScrollView>
  );
}

function DodgingRow({ offset, index }: { offset: SharedValue<number>; index: number }) {
  // The list starts at the screen's top, so a row's place on screen is its place in the list less
  // how far the list has scrolled.
  const top = useDerivedValue(() => index * rowHeight - offset.get());
  const { left, right } = useSideClearance(top, rowHeight);
  // The row already keeps a gutter from each edge, so it only moves for what's left over.
  const labelStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: Math.max(left.get() - gutter, 0) }],
  }));
  const buttonsStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -Math.max(right.get() - gutter, 0) }],
  }));
  return (
    <View style={[styles.row, index % 2 === 1 && styles.rowAlt]}>
      <Animated.View style={[styles.chip, labelStyle]}>
        <Text style={styles.chipText}>Row {index + 1}</Text>
      </Animated.View>
      <Animated.View style={[styles.buttons, buttonsStyle]}>
        <View style={styles.dot} />
        <View style={styles.dot} />
      </Animated.View>
    </View>
  );
}

/** The raw values on the JS thread, re-rendered on every change. */
function Details() {
  const regions = useRegions();
  return (
    <ScrollView style={styles.detailsScroll}>
      <Text style={styles.label}>
        {isAvailable()
          ? 'Reserved regions available'
          : 'Reserved regions unavailable (needs iOS 27.1)'}
      </Text>
      <Text style={styles.mono}>{format(regions)}</Text>
    </ScrollView>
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
  screen: {
    flex: 1,
    backgroundColor: '#f2f2f7',
  },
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
  bar: {
    position: 'absolute',
    left: gutter,
    height: barHeight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    ...StyleSheet.absoluteFill,
    borderRadius: 22,
    backgroundColor: '#1c1c1e',
  },
  barText: {
    color: '#fff',
    fontWeight: '600',
  },
  details: {
    position: 'absolute',
    left: gutter,
    right: gutter,
    bottom: 104,
    maxHeight: 220,
    padding: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
  },
  switch: {
    position: 'absolute',
    right: gutter,
    bottom: 48,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 22,
    backgroundColor: '#007aff',
  },
  switchText: {
    color: '#fff',
    fontWeight: '600',
  },
  list: {
    paddingBottom: 160,
  },
  row: {
    height: rowHeight,
    paddingHorizontal: gutter,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowAlt: {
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
  buttons: {
    flexDirection: 'row',
    gap: 8,
  },
  dot: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1c1c1e',
  },
  detailsScroll: {
    flexGrow: 0,
  },
  label: {
    fontWeight: '600',
    marginBottom: 6,
  },
  mono: {
    fontFamily: 'Menlo',
    fontSize: 12,
  },
});
