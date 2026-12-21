import { type NativeModule, requireOptionalNativeModule } from 'expo';

import type { Regions, RegionsChangeEvent } from './ExpoDodge.types';

type Events = {
  change(event: RegionsChangeEvent): void;
};

declare class ExpoDodgeModule extends NativeModule<Events> {
  readonly isAvailable: boolean;
  getRegions(): Regions;
  /** Takes a worklet made serializable with `createSerializable` from `react-native-worklets`. */
  addWorkletListener(worklet: unknown): number;
  removeWorkletListener(id: number): void;
}

/** `null` in builds without the native module, such as Expo Go. Web uses `ExpoDodgeModule.web.ts`. */
export default requireOptionalNativeModule<ExpoDodgeModule>('ExpoDodge');
