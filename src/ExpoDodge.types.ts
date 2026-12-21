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
  /** The spacing the system suggests keeping between content and the region. */
  margins: Insets;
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
   * How long the system animates this change, in seconds. Match it, for example with
   * `withTiming(value, { duration: regions.duration * 1000 })`, to move in step with the system.
   * 0 when the change applies at once or follows a gesture frame by frame.
   */
  duration: number;
};

export type RegionsChangeEvent = Regions;
