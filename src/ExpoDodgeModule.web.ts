import { NativeModule, registerWebModule } from 'expo';

import type { Insets, Region, Regions, RegionsChangeEvent } from './ExpoDodge.types';
import { emptyRegions, sameRegions } from './regions';

type Events = {
  change(event: RegionsChangeEvent): void;
};

type Listener = (event: RegionsChangeEvent) => void;

const noInsets: Insets = { top: 0, left: 0, bottom: 0, right: 0 };

/**
 * The browser's share of the regions: the safe area from `env(safe-area-inset-*)`, and the fold
 * from the Viewport Segments API on browsers that run across two screens. Browsers expose no
 * camera cutout or vertical bar, so there are no occlusions and `verticalBar` is `null`. Changes
 * are read on `resize`, which browsers fire on rotation and when the segments or the safe area
 * change, and only while something listens.
 */
class ExpoDodgeModule extends NativeModule<Events> {
  readonly isAvailable = false;
  private current: Regions = emptyRegions;
  private probe: HTMLElement | null = null;
  private worklets = new Map<number, Listener>();
  private nextId = 0;
  private hasChangeListeners = false;
  private isListening = false;

  getRegions(): Regions {
    // Static rendering runs without a window, so it renders as if nothing were reserved and the
    // client's first render can differ once it reads the real safe area.
    if (typeof window === 'undefined') {
      return emptyRegions;
    }
    // Without a resize listener the last reading may be stale.
    if (!this.isListening) {
      this.current = this.read();
    }
    return this.current;
  }

  /** On web Reanimated runs worklets on the JS thread, so a worklet is called like any function. */
  addWorkletListener(worklet: unknown): number {
    if (typeof worklet !== 'function') {
      throw new Error('ExpoDodge: addWorkletListener takes a function.');
    }
    const listener: Listener = (event) => {
      worklet(event);
    };
    this.nextId += 1;
    this.worklets.set(this.nextId, listener);
    listener(this.getRegions());
    this.syncListening();
    return this.nextId;
  }

  removeWorkletListener(id: number): void {
    this.worklets.delete(id);
    this.syncListening();
  }

  startObserving(): void {
    this.hasChangeListeners = true;
    this.syncListening();
  }

  stopObserving(): void {
    this.hasChangeListeners = false;
    this.syncListening();
  }

  private syncListening() {
    const shouldListen =
      typeof window !== 'undefined' && (this.hasChangeListeners || this.worklets.size > 0);
    if (shouldListen === this.isListening) {
      return;
    }
    if (shouldListen) {
      this.current = this.read();
      window.addEventListener('resize', this.update);
    } else {
      window.removeEventListener('resize', this.update);
    }
    this.isListening = shouldListen;
  }

  private update = () => {
    const next = this.read();
    if (sameRegions(next, this.current)) {
      return;
    }
    this.current = next;
    for (const listener of this.worklets.values()) {
      // A throwing worklet must not keep the others, or the change event, from seeing the change.
      try {
        listener(next);
      } catch (error) {
        reportError(error);
      }
    }
    this.emit('change', next);
  };

  private read(): Regions {
    return { ...emptyRegions, safeArea: this.readSafeArea(), divisions: readDivisions() };
  }

  /**
   * `env()` only resolves inside CSS, so a hidden element padded by the insets reports them. They
   * stay 0 unless the page's viewport meta tag has `viewport-fit=cover`.
   */
  private readSafeArea(): Insets {
    if (!this.probe) {
      const probe = document.createElement('div');
      probe.setAttribute('aria-hidden', 'true');
      probe.style.cssText =
        'position:fixed;top:0;left:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
        'padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) ' +
        'env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
      document.body.appendChild(probe);
      this.probe = probe;
    }
    const style = getComputedStyle(this.probe);
    return {
      top: parseFloat(style.paddingTop) || 0,
      left: parseFloat(style.paddingLeft) || 0,
      bottom: parseFloat(style.paddingBottom) || 0,
      right: parseFloat(style.paddingRight) || 0,
    };
  }
}

/** The gaps between the viewport's segments, side by side or stacked, as divisions. */
function readDivisions(): Region[] {
  const segments = viewportSegments();
  const divisions: Region[] = [];
  for (let index = 1; index < segments.length; index += 1) {
    const before = segments[index - 1];
    const after = segments[index];
    const frame =
      after.left >= before.right
        ? { x: before.right, y: 0, width: after.left - before.right, height: window.innerHeight }
        : { x: 0, y: before.bottom, width: window.innerWidth, height: after.top - before.bottom };
    divisions.push({ frame, margins: noInsets });
  }
  return divisions;
}

/** `window.viewport.segments`, which TypeScript's DOM types don't include yet. */
function viewportSegments(): DOMRectReadOnly[] {
  if (!('viewport' in window)) {
    return [];
  }
  const { viewport } = window;
  if (typeof viewport !== 'object' || viewport === null || !('segments' in viewport)) {
    return [];
  }
  const { segments } = viewport;
  if (!Array.isArray(segments)) {
    return [];
  }
  return segments.filter(
    (segment: unknown): segment is DOMRectReadOnly => segment instanceof DOMRectReadOnly
  );
}

export default registerWebModule(ExpoDodgeModule, 'ExpoDodge');
