import type { Fold, Insets, Rect, Region, Regions } from './ExpoDodge.types';

/** What builds without the native module report: nothing reserved and no safe area. */
export const emptyRegions: Regions = {
  occlusions: [],
  divisions: [],
  verticalBar: null,
  safeArea: { top: 0, left: 0, bottom: 0, right: 0 },
  duration: 0,
  animation: null,
};

/**
 * Whether two readings describe the same layout. `duration` and `animation` are left out, as on
 * iOS, since the same layout can arrive with or without an animation.
 */
export function sameRegions(a: Regions, b: Regions): boolean {
  return (
    a.verticalBar === b.verticalBar &&
    sameInsets(a.safeArea, b.safeArea) &&
    sameList(a.occlusions, b.occlusions) &&
    sameList(a.divisions, b.divisions)
  );
}

/** The panes on each side of the first division, or `null` without one. */
export function foldIn({ divisions }: Regions, width: number, height: number): Fold | null {
  if (divisions.length === 0) {
    return null;
  }
  const { frame } = divisions[0];
  if (frame.width < frame.height) {
    return {
      direction: 'row',
      gap: frame.width,
      first: frame.x,
      second: width - frame.x - frame.width,
    };
  }
  return {
    direction: 'column',
    gap: frame.height,
    first: frame.y,
    second: height - frame.y - frame.height,
  };
}

function sameList(a: Region[], b: Region[]): boolean {
  return (
    a.length === b.length &&
    a.every((region, index) => {
      const other = b[index];
      return sameRect(region.frame, other.frame) && sameInsets(region.margins, other.margins);
    })
  );
}

function sameRect(a: Rect, b: Rect): boolean {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}

function sameInsets(a: Insets, b: Insets): boolean {
  return a.top === b.top && a.left === b.left && a.bottom === b.bottom && a.right === b.right;
}
