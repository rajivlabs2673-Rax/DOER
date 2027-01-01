import { NativeModule, requireNativeModule } from 'expo';

declare class AppBlockerModule extends NativeModule {
  /** Starts a lock for `seconds` (never shortens a running one). Returns unlock time in ms. */
  startLock(seconds: number): number;
  /** Applies a lock started on another device (ms times). Never shortens. Returns unlock time in ms. */
  applyLock(startedAtMs: number, endsAtMs: number): number;
  /** Unlock time in ms while locked, else null. */
  getLockEndsAt(): number | null;
  /** Start of the current or last lock in ms, else null. */
  getLockStartedAt(): number | null;
  /** When the "Is DOER Locked?" Shortcuts action last ran (ms), else null. */
  getLastCheckAt(): number | null;
  /** Shows, moves or removes the Lock Screen countdown (Live Activity) to match the lock. */
  syncLiveActivity(): void;
  /** Random secret the Shortcuts action uses to check browser locks. */
  getDeviceKey(): string;
  /** Let the Shortcuts action ask the server (only while signed in). */
  setCloudCheck(on: boolean): void;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  /** Puts text on the clipboard. */
  copyText(text: string): void;
}

export default requireNativeModule<AppBlockerModule>('AppBlocker');
