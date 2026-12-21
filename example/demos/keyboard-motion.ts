import { useKeyboardHandler, type NativeEvent } from 'react-native-keyboard-controller';
import { useSharedValue } from 'react-native-reanimated';

/**
 * How far the keyboard is up, set on the UI thread every frame it moves, including while it is
 * dragged down interactively, and how much of the way (0 to 1).
 */
export function useKeyboardMotion() {
  const height = useSharedValue(0);
  const progress = useSharedValue(0);
  const follow = (event: NativeEvent) => {
    'worklet';
    height.set(event.height);
    // iOS can report a keyboard as shown with no height, which gives 0 / 0 for its progress.
    progress.set(event.height > 0 && Number.isFinite(event.progress) ? event.progress : 0);
  };
  useKeyboardHandler({ onMove: follow, onInteractive: follow, onEnd: follow }, []);
  return { height, progress };
}
