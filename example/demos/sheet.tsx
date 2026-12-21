import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedRef, useScrollOffset } from 'react-native-reanimated';

import { Chip, DodgingRow, Dots, rowHeight } from './row';

const handleHeight = 20;
const rows = Array.from({ length: 30 }, (_, index) => index);

/**
 * A sheet resting at half height that pulls up to the top of the screen. Its header only makes room
 * for the status column once the sheet is pulled up beside it, and its rows dodge as they scroll on.
 * The sheet is the scrolled content, so its place on screen is where it rests less the offset.
 */
export function SheetDemo({ lead }: { lead: number }) {
  const { height } = useWindowDimensions();
  const rest = Math.round(height * 0.55);
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const offset = useScrollOffset(scrollRef);
  return (
    <Animated.ScrollView
      ref={scrollRef}
      contentInsetAdjustmentBehavior="never"
      // Rests at half height or pulled all the way up; past that the sheet's own rows scroll.
      snapToOffsets={[rest]}
      snapToEnd={false}
      decelerationRate="fast"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.content}>
      <View style={{ height: rest }} />
      <View style={styles.sheet}>
        <View style={styles.handleArea}>
          <View style={styles.handle} />
        </View>
        <DodgingRow
          offset={offset}
          y={rest + handleHeight}
          lead={lead}
          start={<Chip label="Sheet header" />}
          end={<Dots />}
        />
        {rows.map((index) => (
          <DodgingRow
            key={index}
            offset={offset}
            y={rest + handleHeight + (index + 1) * rowHeight}
            lead={lead}
            shaded={index % 2 === 0}
            start={<Chip label={`Item ${index + 1}`} />}
            end={<Dots />}
          />
        ))}
      </View>
    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 160,
  },
  sheet: {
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
});
