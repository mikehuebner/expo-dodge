import { Pressable, StyleSheet, Text, TextInput, useWindowDimensions } from 'react-native';
import {
  KeyboardAwareScrollView,
  KeyboardController,
  useKeyboardState,
} from 'react-native-keyboard-controller';
import Animated, {
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
} from 'react-native-reanimated';

import { useKeyboardMotion } from './keyboard-motion';
import { Chip, DodgingRow, gutter, rowHeight, useSideShift } from './row';

const fields = Array.from({ length: 24 }, (_, index) => index);
const toolbarHeight = 44;
const toolbarGap = 8;
/** How much room the toolbar takes above the keyboard, so other floating controls can sit above it. */
export const toolbarSpace = toolbarHeight + toolbarGap * 2;

/**
 * A form of text fields under the status bar, with a toolbar riding the keyboard. The rows move two
 * ways: by hand, and when the keyboard scrolls the focused field into view. The toolbar's band moves
 * with the keyboard, frame by frame, also while it is dragged down, and in landscape it rises
 * beside the camera.
 */
export function KeyboardDemo({ lead }: { lead: number }) {
  const offset = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    offset.set(event.contentOffset.y);
  });
  return (
    <>
      <KeyboardAwareScrollView
        onScroll={onScroll}
        contentInsetAdjustmentBehavior="never"
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        bottomOffset={toolbarSpace}
        contentContainerStyle={styles.content}>
        {fields.map((index) => (
          <DodgingRow
            key={index}
            offset={offset}
            y={index * rowHeight}
            lead={lead}
            shaded={index % 2 === 1}
            start={<Chip label={`Field ${index + 1}`} />}
            end={<TextInput style={styles.input} placeholder="Type here" />}
          />
        ))}
      </KeyboardAwareScrollView>
      <KeyboardToolbar lead={lead} />
    </>
  );
}

/** ↑ ↓ and Done, floating just above the keyboard, clear of whatever is beside it there. */
function KeyboardToolbar({ lead }: { lead: number }) {
  const shown = useKeyboardState((state) => state.isVisible);
  const { height: keyboard, progress } = useKeyboardMotion();
  const { height: windowHeight } = useWindowDimensions();
  const top = useDerivedValue(() => windowHeight - keyboard.get() - toolbarGap - toolbarHeight);
  const { startStyle, endStyle } = useSideShift(top, toolbarHeight, lead);
  const barStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: top.get() }],
  }));
  if (!shown) {
    return null;
  }
  return (
    <Animated.View pointerEvents="box-none" style={[styles.toolbar, barStyle]}>
      <Animated.View style={[styles.group, startStyle]}>
        <ToolbarButton
          label="↑"
          accessibilityLabel="Previous field"
          onPress={() => KeyboardController.setFocusTo('prev')}
        />
        <ToolbarButton
          label="↓"
          accessibilityLabel="Next field"
          onPress={() => KeyboardController.setFocusTo('next')}
        />
      </Animated.View>
      <Animated.View style={endStyle}>
        <ToolbarButton label="Done" onPress={() => KeyboardController.dismiss()} />
      </Animated.View>
    </Animated.View>
  );
}

function ToolbarButton({
  label,
  accessibilityLabel = label,
  onPress,
}: {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={styles.button}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}>
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 160,
  },
  input: {
    width: 150,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#fff',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#c7c7cc',
  },
  toolbar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: toolbarHeight,
    paddingHorizontal: gutter,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  group: {
    flexDirection: 'row',
    gap: 8,
  },
  button: {
    minWidth: 44,
    height: toolbarHeight,
    paddingHorizontal: 14,
    borderRadius: toolbarHeight / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1c1c1e',
  },
  buttonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 16,
  },
});
