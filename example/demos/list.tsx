import { StyleSheet } from 'react-native';
import Animated, { useAnimatedRef, useScrollOffset } from 'react-native-reanimated';

import { Chip, DodgingRow, Dots, rowHeight } from './row';

const rows = Array.from({ length: 40 }, (_, index) => index);

/** A list running under the status bar, its rows dodging as they scroll past the regions. */
export function ListDemo({ lead }: { lead: number }) {
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const offset = useScrollOffset(scrollRef);
  return (
    <Animated.ScrollView
      ref={scrollRef}
      // Rows start at the very top so they scroll right through the regions.
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={styles.content}>
      {rows.map((index) => (
        <DodgingRow
          key={index}
          offset={offset}
          y={index * rowHeight}
          lead={lead}
          shaded={index % 2 === 1}
          start={<Chip label={`Row ${index + 1}`} />}
          end={<Dots />}
        />
      ))}
    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 160,
  },
});
