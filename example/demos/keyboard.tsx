import {
  type KeyboardTypeOptions,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
} from 'react-native';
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
import { gutter, type Motion, useDodge } from './motion';
import { DodgingRow, rowHeight } from './row';

const fields: { label: string; placeholder: string; keyboard?: KeyboardTypeOptions }[] = [
  { label: 'First name', placeholder: 'Ada' },
  { label: 'Last name', placeholder: 'Lovelace' },
  { label: 'Company', placeholder: 'Analytical Engines' },
  { label: 'Role', placeholder: 'Engineer' },
  { label: 'Email', placeholder: 'ada@example.com', keyboard: 'email-address' },
  { label: 'Phone', placeholder: '555 0100', keyboard: 'phone-pad' },
  { label: 'Website', placeholder: 'example.com', keyboard: 'url' },
  { label: 'Street', placeholder: '12 Ockham Lane' },
  { label: 'City', placeholder: 'London' },
  { label: 'Region', placeholder: 'Surrey' },
  { label: 'Postcode', placeholder: 'KT11' },
  { label: 'Country', placeholder: 'United Kingdom' },
  { label: 'Birthday', placeholder: '10 December' },
  { label: 'Language', placeholder: 'English' },
  { label: 'Nickname', placeholder: 'Countess' },
  { label: 'Notes', placeholder: 'Met at the lecture' },
];
const toolbarHeight = 44;
const toolbarGap = 8;
const toolbarSpace = toolbarHeight + toolbarGap * 2;

/**
 * A contact form under the status bar, with a toolbar riding the keyboard. The rows move two
 * ways: by hand, and when the keyboard scrolls the focused field into view. The toolbar's band moves
 * with the keyboard, frame by frame, also while it is dragged down, and in landscape it rises
 * beside the camera.
 */
export function KeyboardDemo({ motion }: { motion: Motion }) {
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
        {fields.map(({ label, placeholder, keyboard }, index) => (
          <DodgingRow
            key={label}
            offset={offset}
            y={index * rowHeight}
            motion={motion}
            start={<Text style={styles.label}>{label}</Text>}
            end={
              <TextInput
                style={styles.input}
                accessibilityLabel={label}
                placeholder={placeholder}
                keyboardType={keyboard}
              />
            }
          />
        ))}
      </KeyboardAwareScrollView>
      <KeyboardToolbar motion={motion} />
    </>
  );
}

/** ↑ ↓ and Done, floating just above the keyboard, clear of whatever is beside it there. */
function KeyboardToolbar({ motion }: { motion: Motion }) {
  const shown = useKeyboardState((state) => state.isVisible);
  const { height: keyboard, progress } = useKeyboardMotion();
  const { height: windowHeight } = useWindowDimensions();
  const top = useDerivedValue(() => windowHeight - keyboard.get() - toolbarGap - toolbarHeight);
  const { bandStyle, startStyle, endStyle } = useDodge(top, toolbarHeight, motion);
  const barStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: top.get() }],
  }));
  if (!shown) {
    return null;
  }
  return (
    <Animated.View pointerEvents="box-none" style={[styles.toolbar, barStyle]}>
      <Animated.View pointerEvents="box-none" style={[styles.band, bandStyle]}>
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
    paddingBottom: 200,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1c1c1e',
  },
  input: {
    width: 180,
    height: 44,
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
  },
  band: {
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
