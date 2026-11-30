import { NativeModule, requireNativeModule } from 'expo';

declare class AppBlockerModule extends NativeModule {
  /** Starts a lock for `seconds` (never shortens a running one). Returns unlock time in ms. */
  startLock(seconds: number): number;
  /** Unlock time in ms while locked, else null. */
  getLockEndsAt(): number | null;
}

export default requireNativeModule<AppBlockerModule>('AppBlocker');
