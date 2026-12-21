import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedRef, useScrollOffset } from 'react-native-reanimated';

import type { Motion } from './motion';
import { DodgingRow, Label, rowHeight } from './row';

const handleHeight = 20;
const places = [
  { name: 'Harbor Coffee', detail: 'Open until 6 pm', distance: '2 min', color: '#a2845e' },
  { name: 'Corner Books', detail: 'Used and new', distance: '4 min', color: '#5856d6' },
  { name: 'Fern & Co', detail: 'Plants and pots', distance: '5 min', color: '#34c759' },
  { name: 'Night Market', detail: 'Opens at 5 pm', distance: '8 min', color: '#ff3b30' },
  { name: 'City Pool', detail: 'Lanes free now', distance: '11 min', color: '#32ade6' },
];
const rows = Array.from({ length: 25 }, (_, index) => ({
  id: index,
  ...places[index % places.length],
}));

/**
 * A map with a sheet resting at half height that pulls up to the top of the screen. Its header only
 * makes room for the status column once it is pulled up beside it, and its rows dodge as they
 * scroll on. The sheet is the scrolled content, so its place on screen is where it rests less the
 * offset.
 */
export function SheetDemo({ motion }: { motion: Motion }) {
  const { height } = useWindowDimensions();
  const rest = Math.round(height * 0.4);
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const offset = useScrollOffset(scrollRef);
  return (
    <View style={styles.map}>
      <View style={[styles.road, styles.avenue]} />
      <View style={[styles.road, styles.street]} />
      <View style={styles.pin} />
      <Animated.ScrollView
        ref={scrollRef}
        contentInsetAdjustmentBehavior="never"
        // Rests at half height or pulled all the way up; past that the sheet's own rows scroll.
        snapToOffsets={[rest]}
        snapToEnd={false}
        decelerationRate="fast"
        showsVerticalScrollIndicator={false}>
        <View style={{ height: rest }} />
        <View style={styles.sheet}>
          <View style={styles.handleArea}>
            <View style={styles.handle} />
          </View>
          <DodgingRow
            offset={offset}
            y={rest + handleHeight}
            motion={motion}
            start={<Text style={styles.heading}>Nearby</Text>}
            end={<Tag label="Filter" />}
          />
          {rows.map(({ id, name, detail, distance, color }) => (
            <DodgingRow
              key={id}
              offset={offset}
              y={rest + handleHeight + (id + 1) * rowHeight}
              motion={motion}
              start={<Label badge={name[0]} color={color} title={name} detail={detail} />}
              end={<Tag label={distance} />}
            />
          ))}
        </View>
      </Animated.ScrollView>
    </View>
  );
}

function Tag({ label }: { label: string }) {
  return (
    <View style={styles.tag}>
      <Text style={styles.tagText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  map: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: '#d5e8d4',
  },
  road: {
    position: 'absolute',
    height: 22,
    left: -100,
    right: -100,
    backgroundColor: '#fff',
  },
  avenue: {
    top: 90,
    transform: [{ rotate: '-12deg' }],
  },
  street: {
    top: 160,
    transform: [{ rotate: '58deg' }],
  },
  pin: {
    position: 'absolute',
    top: 130,
    left: '30%',
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 4,
    borderColor: '#fff',
    backgroundColor: '#007aff',
  },
  sheet: {
    paddingBottom: 200,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: '#fff',
    boxShadow: '0 -4px 24px rgba(0, 0, 0, 0.12)',
  },
  handleArea: {
    height: handleHeight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handle: {
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#c7c7cc',
  },
  heading: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1c1c1e',
  },
  tag: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#e1efff',
  },
  tagText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0060df',
  },
});
