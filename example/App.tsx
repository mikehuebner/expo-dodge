import { StatusBar } from 'expo-status-bar';
import { type ComponentType, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import Animated, {
  useAnimatedRef,
  useAnimatedStyle,
  useDerivedValue,
  useScrollOffset,
} from 'react-native-reanimated';

import { BarDemo } from './demos/bar';
import { FoldDemo } from './demos/fold';
import { KeyboardDemo } from './demos/keyboard';
import { ListDemo } from './demos/list';
import { gutter, type Motion, motions, useShift } from './demos/motion';
import { Outlines, Values } from './demos/outlines';
import { DodgingRow, Label, rowHeight } from './demos/row';
import { SheetDemo } from './demos/sheet';
import { TileDemo } from './demos/tile';

type Demo = {
  name: string;
  /** What to do in it to see it dodge. */
  hint: string;
  color: string;
  Screen: ComponentType<{ motion: Motion }>;
  motions: Motion[];
};

const everyMotion: Motion[] = ['follow', 'ease', 'spring', 'scale', 'tuck'];

const demos: Demo[] = [
  {
    name: 'Inbox',
    hint: 'Scroll rows past the camera',
    color: '#007aff',
    Screen: ListDemo,
    motions: everyMotion,
  },
  {
    name: 'Contact form',
    hint: 'Tap a field near the bottom',
    color: '#34c759',
    Screen: KeyboardDemo,
    motions: everyMotion,
  },
  {
    name: 'Map sheet',
    hint: 'Pull the sheet to the top',
    color: '#ff9500',
    Screen: SheetDemo,
    motions: everyMotion,
  },
  {
    name: 'Address bar',
    hint: 'Tap the bar, then rotate',
    color: '#1c1c1e',
    Screen: BarDemo,
    motions: ['follow', 'ease', 'spring'],
  },
  {
    name: 'Floating video',
    hint: 'Drag it up the side',
    color: '#5856d6',
    Screen: TileDemo,
    motions: ['follow', 'ease', 'spring'],
  },
  {
    name: 'Player on the fold',
    hint: 'Half-fold the phone',
    color: '#ff2d55',
    Screen: FoldDemo,
    motions: ['spring', 'ease'],
  },
];

const headerHeight = 120;
/** With a hint that takes two lines, the tallest it gets. */
const panelHeight = 104;
const panelBottom = 36;

export default function App() {
  const [demo, setDemo] = useState<Demo | null>(null);
  const [motion, setMotion] = useState<Motion>('follow');
  const [outlined, setOutlined] = useState(false);

  const choices = demo ? demo.motions : everyMotion;
  const active = choices.includes(motion) ? motion : choices[0];

  return (
    <KeyboardProvider statusBarTranslucent navigationBarTranslucent>
      <View style={styles.screen}>
        <StatusBar style={demo?.Screen === FoldDemo ? 'light' : 'dark'} />
        {demo ? <demo.Screen motion={active} /> : <Menu motion={active} onOpen={setDemo} />}
        {outlined ? <Outlines /> : null}
        <Panel
          demo={demo}
          choices={choices}
          motion={active}
          outlined={outlined}
          onBack={() => setDemo(null)}
          onChoose={setMotion}
          onOutline={setOutlined}
        />
      </View>
    </KeyboardProvider>
  );
}

/** Goes back, picks the motion and toggles the outlines, over every screen. */
function Panel({
  demo,
  choices,
  motion,
  outlined,
  onBack,
  onChoose,
  onOutline,
}: {
  demo: Demo | null;
  choices: Motion[];
  motion: Motion;
  outlined: boolean;
  onBack: () => void;
  onChoose: (motion: Motion) => void;
  onOutline: (outlined: boolean) => void;
}) {
  // Sideways, the camera of an ordinary iPhone sits beside the panel.
  const { height } = useWindowDimensions();
  const panelTop = useDerivedValue(() => height - panelBottom - panelHeight);
  const { left } = useShift(panelTop, panelHeight, 'ease');
  const panelStyle = useAnimatedStyle(() => ({ transform: [{ translateX: left.get() }] }));

  return (
    <Animated.View style={[styles.panel, panelStyle]}>
      <Text style={styles.hint}>
        {demo ? `${demo.hint}. ` : ''}
        {motions[motion].hint}
      </Text>
      <View style={styles.controls}>
        {demo ? (
          <Pressable
            style={styles.round}
            accessibilityRole="button"
            accessibilityLabel="All demos"
            onPress={onBack}>
            <Text style={styles.roundText}>‹</Text>
          </Pressable>
        ) : null}
        <View style={styles.picker}>
          {choices.map((choice) => (
            <Pressable
              key={choice}
              style={[styles.choice, choice === motion && styles.chosen]}
              accessibilityRole="button"
              accessibilityState={{ selected: choice === motion }}
              onPress={() => onChoose(choice)}>
              <Text style={[styles.choiceText, choice === motion && styles.chosenText]}>
                {motions[choice].name}
              </Text>
            </Pressable>
          ))}
        </View>
        <Pressable
          style={[styles.round, outlined && styles.chosen]}
          accessibilityRole="switch"
          accessibilityLabel="Outline what the system reserves"
          accessibilityState={{ checked: outlined }}
          onPress={() => onOutline(!outlined)}>
          <Text style={[styles.roundText, outlined && styles.chosenText]}>⬚</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

/** The list of demos, which dodges like any other list. */
function Menu({ motion, onOpen }: { motion: Motion; onOpen: (demo: Demo) => void }) {
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const offset = useScrollOffset(scrollRef);
  return (
    <Animated.ScrollView
      ref={scrollRef}
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={styles.menu}>
      <View style={styles.header}>
        <DodgingRow
          offset={offset}
          y={headerHeight - rowHeight}
          motion={motion}
          start={<Text style={styles.title}>Dodge</Text>}
          end={null}
        />
      </View>
      {demos.map((demo, index) => (
        <Pressable key={demo.name} accessibilityRole="button" onPress={() => onOpen(demo)}>
          <DodgingRow
            offset={offset}
            y={headerHeight + index * rowHeight}
            motion={motion}
            start={
              <Label
                badge={String(index + 1)}
                color={demo.color}
                title={demo.name}
                detail={demo.hint}
              />
            }
            end={<Text style={styles.chevron}>›</Text>}
          />
        </Pressable>
      ))}
      <Values />
    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f2f2f7',
  },
  menu: {
    paddingBottom: 200,
  },
  header: {
    height: headerHeight,
    justifyContent: 'flex-end',
  },
  title: {
    fontSize: 34,
    fontWeight: '700',
    color: '#1c1c1e',
  },
  chevron: {
    fontSize: 24,
    color: '#8e8e93',
  },
  panel: {
    position: 'absolute',
    left: gutter,
    right: gutter,
    bottom: panelBottom,
    // Narrow enough to stay on one half of an unfolded iPhone Duo.
    maxWidth: 424,
    padding: 10,
    gap: 8,
    borderRadius: 28,
    borderCurve: 'continuous',
    backgroundColor: '#fff',
    boxShadow: '0 4px 24px rgba(0, 0, 0, 0.18)',
  },
  hint: {
    paddingHorizontal: 8,
    fontSize: 13,
    color: '#6c6c70',
  },
  controls: {
    flexDirection: 'row',
    gap: 8,
  },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e5e5ea',
  },
  roundText: {
    fontSize: 22,
    color: '#1c1c1e',
  },
  picker: {
    flex: 1,
    flexDirection: 'row',
    borderRadius: 22,
    backgroundColor: '#e5e5ea',
  },
  choice: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chosen: {
    backgroundColor: '#1c1c1e',
  },
  choiceText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1c1c1e',
  },
  chosenText: {
    color: '#fff',
  },
});
