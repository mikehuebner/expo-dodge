import { useRegions } from 'expo-dodge';
import { useAnimatedRegions } from 'expo-dodge/reanimated';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { gutter, type Motion, spring } from './motion';

const radius = 32;

/**
 * A player on one card. Half-fold the phone and the card parts along the fold, artwork on one half
 * and controls on the other; open it flat and it closes up again.
 */
export function FoldDemo({ motion }: { motion: Motion }) {
  const { width, height } = useWindowDimensions();
  const wide = width > height;
  // A layout choice, not something that moves, so React state is fine here. The same room is kept
  // on both sides so the card's middle stays on the fold.
  const { safeArea } = useRegions();
  const side = Math.max(safeArea.left, safeArea.right) + gutter;
  const regions = useAnimatedRegions();

  const parted = useDerivedValue(() => {
    const fold = regions.get().divisions.find(({ frame }) => frame.width < frame.height === wide);
    const thickness = fold ? Math.min(fold.frame.width, fold.frame.height) : 0;
    return motion === 'spring' ? withSpring(thickness / 2, spring) : withTiming(thickness / 2);
  });
  const firstStyle = useAnimatedStyle(() => partStyle(-parted.get(), wide));
  const secondStyle = useAnimatedStyle(() => partStyle(parted.get(), wide));

  return (
    <View style={[styles.screen, wide ? styles.wide : styles.tall, { paddingHorizontal: side }]}>
      <Animated.View
        style={[styles.half, styles.artwork, wide ? styles.leftHalf : styles.topHalf, firstStyle]}>
        <View style={styles.sun} />
      </Animated.View>
      <Animated.View
        style={[styles.half, wide ? styles.rightHalf : styles.bottomHalf, secondStyle]}>
        <Text style={styles.song}>Along the Seam</Text>
        <Text style={styles.artist}>The Hinges</Text>
        <View style={styles.track}>
          <View style={styles.played} />
        </View>
        <Text style={styles.transport}>◀◀ ▶ ▶▶</Text>
      </Animated.View>
    </View>
  );
}

function partStyle(distance: number, wide: boolean) {
  'worklet';
  return { transform: [wide ? { translateX: distance } : { translateY: distance }] };
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#1a1423',
  },
  // Both end above the motion picker. The fold crosses a tall screen's middle, so the card has to
  // keep the same room at the top there.
  wide: {
    flexDirection: 'row',
    paddingTop: 40,
    paddingBottom: 150,
  },
  tall: {
    flexDirection: 'column',
    paddingVertical: 150,
  },
  half: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 20,
    borderCurve: 'continuous',
    backgroundColor: '#fff',
  },
  artwork: {
    backgroundColor: '#ff7a59',
    experimental_backgroundImage: 'linear-gradient(160deg, #ffb457, #ff4f7b 60%, #6a3df0)',
  },
  leftHalf: {
    borderTopLeftRadius: radius,
    borderBottomLeftRadius: radius,
  },
  rightHalf: {
    borderTopRightRadius: radius,
    borderBottomRightRadius: radius,
  },
  topHalf: {
    borderTopLeftRadius: radius,
    borderTopRightRadius: radius,
  },
  bottomHalf: {
    borderBottomLeftRadius: radius,
    borderBottomRightRadius: radius,
  },
  sun: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
  },
  song: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1c1c1e',
  },
  artist: {
    fontSize: 16,
    color: '#6c6c70',
  },
  track: {
    alignSelf: 'stretch',
    height: 6,
    marginVertical: 8,
    borderRadius: 3,
    backgroundColor: '#e5e5ea',
  },
  played: {
    width: '40%',
    height: 6,
    borderRadius: 3,
    backgroundColor: '#ff4f7b',
  },
  transport: {
    fontSize: 22,
    color: '#1c1c1e',
  },
});
