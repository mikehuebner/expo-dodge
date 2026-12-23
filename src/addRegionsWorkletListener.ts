import { type EventSubscription, installOnUIRuntime } from 'expo';
import { Platform } from 'react-native';
import { createSerializable, getUIRuntimeHolder, isWorkletFunction } from 'react-native-worklets';

import type { RegionsChangeEvent } from './ExpoDodge.types';
import ExpoDodge from './ExpoDodgeModule';

let isInstalledOnUIRuntime = false;

/**
 * Runs `worklet` on the UI thread with every region change, in the same frame UIKit makes it, and
 * once with the current regions right after subscribing. The JS thread is never involved, so it
 * keeps up while JS is busy. Throws when `worklet` is not a worklet.
 */
export function addRegionsWorkletListener(
  worklet: (event: RegionsChangeEvent) => void
): EventSubscription {
  // Checked before the platform, so a missing directive fails everywhere, not only on iOS.
  if (!isWorkletFunction(worklet)) {
    throw new Error(
      "The regions listener must be a worklet. Add the 'worklet' directive as its first statement."
    );
  }
  const native = ExpoDodge;
  if (!native) {
    return { remove() {} };
  }
  // On web, worklets run on the JS thread and there is no UI runtime to install on.
  if (!isInstalledOnUIRuntime && Platform.OS !== 'web') {
    installOnUIRuntime(getUIRuntimeHolder());
    isInstalledOnUIRuntime = true;
  }
  const id = native.addWorkletListener(createSerializable(worklet));
  return { remove: () => native.removeWorkletListener(id) };
}
