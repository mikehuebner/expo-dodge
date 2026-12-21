import { isAvailable, useRegions, type Region, type Regions } from 'expo-dodge';
import { useAnimatedRegions, withSystemTiming } from 'expo-dodge/reanimated';
import { StatusBar } from 'expo-status-bar';
import { type ReactNode, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useDerivedValue,
} from 'react-native-reanimated';

import { KeyboardDemo, toolbarSpace } from './demos/keyboard';
import { useKeyboardMotion } from './demos/keyboard-motion';
import { ListDemo } from './demos/list';
import { gutter } from './demos/row';
import { SheetDemo } from './demos/sheet';

// Enough slots for every region a current device reports; unused slots stay hidden.
const slots = [0, 1, 2, 3];
const barHeight = 44;
const controlsBottom = 48;

const demos = {
  bars: { name: 'Bars', next: 'list' },
  list: { name: 'List', next: 'keyboard' },
  keyboard: { name: 'Keyboard', next: 'sheet' },
  sheet: { name: 'Sheet', next: 'bars' },
} as const;
type Demo = keyof typeof demos;

// How early rows start stepping aside, in points. 0 is the timed step on overlap, to compare.
const leads = [32, 64, 0];

export default function App() {
  return (
    <KeyboardProvider statusBarTranslucent navigationBarTranslucent>
      <Demos />
    </KeyboardProvider>
  );
}

function Demos() {
  const regions = useAnimatedRegions();
  const [showDetails, setShowDetails] = useState(true);
  const [demo, setDemo] = useState<Demo>('bars');
  const [lead, setLead] = useState(leads[0]);

  return (
    <View style={styles.screen}>
      <StatusBar style="auto" />
      {demo === 'list' ? <ListDemo lead={lead} /> : null}
      {demo === 'keyboard' ? <KeyboardDemo lead={lead} /> : null}
      {demo === 'sheet' ? <SheetDemo lead={lead} /> : null}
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
      <Controls>
        {demo === 'bars' ? null : (
          <Pressable
            style={[styles.control, styles.leadControl]}
            accessibilityRole="button"
            onPress={() => setLead(leads[(leads.indexOf(lead) + 1) % leads.length])}>
            <Text style={styles.controlText}>Lead {lead}</Text>
          </Pressable>
        )}
        <Pressable
          style={styles.control}
          accessibilityRole="button"
          onPress={() => setDemo(demos[demo].next)}>
          <Text style={styles.controlText}>{demos[demo].name} ›</Text>
        </Pressable>
      </Controls>
    </View>
  );
}

/** The demo switches, lifted above the keyboard and the keyboard demo's toolbar while it is up. */
function Controls({ children }: { children: ReactNode }) {
  const { height: keyboard, progress } = useKeyboardMotion();
  // The toolbar's room fades in with the keyboard, so the switches rest in place without it.
  const style = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: -Math.max(keyboard.get() + toolbarSpace * progress.get() - controlsBottom, 0),
      },
    ],
  }));
  return <Animated.View style={[styles.controls, style]}>{children}</Animated.View>;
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

  // Scaling instead of setting a width keeps the stretch off the layout pass.
  const pillStyle = useAnimatedStyle(() => {
    const current = regions.get();
    const { left, right } = clearance.get();
    const room = Math.max(right - left, 0);
    return {
      transform: [
        { translateX: withSystemTiming(left - gutter - (barWidth - room) / 2, current) },
        { scaleX: withSystemTiming(room / barWidth, current) },
      ],
    };
  });
  // Moved rather than scaled, so the text never stretches with the pill.
  const labelStyle = useAnimatedStyle(() => {
    const current = regions.get();
    const { left, right } = clearance.get();
    return {
      transform: [{ translateX: withSystemTiming((left + right - width) / 2, current) }],
    };
  });

  return (
    <View pointerEvents="none" style={[styles.bar, { top: y, width: barWidth }]}>
      <Animated.View style={[styles.pill, pillStyle]} />
      <Animated.Text style={[styles.barText, labelStyle]}>{label}</Animated.Text>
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
  controls: {
    position: 'absolute',
    right: gutter,
    bottom: controlsBottom,
    flexDirection: 'row',
    gap: 8,
  },
  control: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 22,
    backgroundColor: '#007aff',
  },
  leadControl: {
    backgroundColor: '#5856d6',
  },
  controlText: {
    color: '#fff',
    fontWeight: '600',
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
