/** A rectangle in points, in the root view's coordinates. */
export type Rect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type Insets = {
  top: number;
  left: number;
  bottom: number;
  right: number;
};

/** An area the system reserves on screen. */
export type Region = {
  frame: Rect;
  /** The spacing the system suggests keeping around the region, already included in `frame`. */
  margins: Insets;
};

/** A fold that splits the screen in two, sized to lay out one pane on each side of it. */
export type Fold = {
  /** `row` when the panes sit side by side, `column` when they stack. Fits `flexDirection`. */
  direction: 'row' | 'column';
  /** The room to leave between the panes, with the spacing the system suggests. */
  gap: number;
  /** The width of the left pane, or the height of the top one, up to the screen's edge. */
  first: number;
  /** The width of the right pane, or the height of the bottom one, up to the screen's edge. */
  second: number;
};

export type Regions = {
  /**
   * Areas where the system hides content, such as the camera island, wherever it sits on the
   * current device and orientation.
   */
  occlusions: Region[];
  /** Seams that split the display, such as the fold of an unfolded iPhone Duo. */
  divisions: Region[];
  /**
   * The side of the screen holding the vertical bar, the column that carries the status bar on
   * devices like the iPhone Duo, or `null` while the status bar runs along the top.
   */
  verticalBar: 'left' | 'right' | null;
  /** The window's safe area, which includes the vertical bar while it shows. */
  safeArea: Insets;
  /**
   * Seconds until the system's animation of this change ends. Match it, for example with
   * `withTiming(value, { duration: regions.duration * 1000 })`, to end with the system, or use
   * `withSystemTiming` to follow its curve too. 0 when the change applies at once or follows a
   * gesture frame by frame.
   */
  duration: number;
  /**
   * The animation the system moves this change with, read from Core Animation, or `null` when there
   * is none to follow or the platform doesn't expose one. Pass the regions to `withSystemTiming` to
   * follow it frame for frame.
   */
  animation: RegionsAnimation | null;
};

/** A system animation along a cubic Bézier timing curve. */
export type RegionsAnimation = {
  /**
   * When it starts, in seconds on the `CACurrentMediaTime` clock. Reanimated's frame timestamps
   * use the same clock in milliseconds. Often already past when the change arrives, since UIKit
   * starts animating before the run loop turn that reports it ends.
   */
  beginTime: number;
  /** How long it runs, in seconds. */
  duration: number;
  /** The timing curve's control points, `[x1, y1, x2, y2]`, as in CSS `cubic-bezier()`. */
  curve: [number, number, number, number];
};

/** @deprecated The same as `Regions`, use that instead. */
export type RegionsChangeEvent = Regions;
