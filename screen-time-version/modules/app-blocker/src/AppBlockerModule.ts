import { NativeModule, requireNativeModule } from 'expo';

export type AuthorizationStatus = 'approved' | 'denied' | 'notDetermined';

export type SelectionSummary = {
  apps: number;
  categories: number;
  websites: number;
  total: number;
};

declare class AppBlockerModule extends NativeModule {
  /** Current Screen Time permission state. */
  getAuthorizationStatus(): AuthorizationStatus;
  /** Shows Apple's Screen Time permission prompt (Face ID / passcode). */
  requestAuthorization(): Promise<AuthorizationStatus>;
  /** Presents Apple's FamilyActivityPicker. Resolves with the saved selection. */
  presentPicker(): Promise<SelectionSummary>;
  getSelectionSummary(): SelectionSummary;
  /** Shields the selected apps. Returns false if nothing is selected. */
  startBlocking(): boolean;
  /** Returns false (block stays on) while a Permanent Blocker lock is running. */
  stopBlocking(): boolean;
  isBlocking(): boolean;
  /**
   * Permanent Blocker: blocks the selected apps and locks them for `seconds`.
   * Returns the unlock time (ms since 1970), or null if nothing is selected.
   */
  startPermanentBlock(seconds: number): number | null;
  /** Unlock time (ms since 1970) while locked, else null. Unblocks once time is up. */
  getLockEndsAt(): number | null;
}

export default requireNativeModule<AppBlockerModule>('AppBlocker');
