import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedRef, useScrollOffset } from 'react-native-reanimated';

import type { Motion } from './motion';
import { DodgingRow, Label, rowHeight } from './row';

const messages = [
  { from: 'Ada', text: 'The prototype arrived this morning', time: '9:41', color: '#ff9500' },
  { from: 'Design team', text: 'New icons are ready to review', time: '9:12', color: '#af52de' },
  { from: 'Noor', text: 'Lunch at the usual place?', time: '8:55', color: '#34c759' },
  { from: 'Train tickets', text: 'Your seat is 14A, coach 3', time: '8:30', color: '#007aff' },
  { from: 'Kai', text: 'Photos from the weekend', time: '7:58', color: '#ff2d55' },
  { from: 'Book club', text: 'Chapter six by Thursday', time: '7:20', color: '#5856d6' },
];
const rows = Array.from({ length: 36 }, (_, index) => ({
  id: index,
  ...messages[index % messages.length],
}));

/** An inbox running under the status bar, each row dodging only while it scrolls past. */
export function ListDemo({ motion }: { motion: Motion }) {
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const offset = useScrollOffset(scrollRef);
  return (
    <Animated.ScrollView
      ref={scrollRef}
      // Rows start at the very top so they scroll right through the regions.
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={styles.content}>
      {rows.map(({ id, from, text, time, color }) => (
        <DodgingRow
          key={id}
          offset={offset}
          y={id * rowHeight}
          motion={motion}
          start={<Label badge={from[0]} color={color} title={from} detail={text} />}
          end={
            <View style={styles.time}>
              <Text style={styles.timeText}>{time}</Text>
            </View>
          }
        />
      ))}
    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 200,
  },
  time: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: '#e5e5ea',
  },
  timeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1c1c1e',
    fontVariant: ['tabular-nums'],
  },
});
