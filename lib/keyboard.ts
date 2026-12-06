/**
 * Tap outside to close the keyboard, like Reminders: one tap anywhere outside the to-do being
 * edited ends editing; scrolling never does.
 *
 * Screens spread `tapToDismiss` on the view around their list. It only watches touches, so the
 * native list, its text fields and buttons work exactly as before. A tap that lands in a text
 * field focuses it or moves its cursor, and the field reports that straight away, so those taps
 * are left alone.
 */
import { Keyboard, type GestureResponderEvent } from 'react-native';

const MAX_MOVE = 10; // points: more than this is a scroll, not a tap
const MAX_TAP_MS = 400;
const SETTLE_MS = 150; // time for a tapped field to report focus or a cursor move

let fieldActiveAt = 0;
let start: { x: number; y: number; at: number } | null = null;

/** Text fields call this when they gain focus or their cursor moves. */
export function noteFieldActivity() {
  fieldActiveAt = Date.now();
}

export const tapToDismiss = {
  onTouchStart(e: GestureResponderEvent) {
    const { pageX, pageY } = e.nativeEvent;
    start = e.nativeEvent.touches.length > 1 ? null : { x: pageX, y: pageY, at: Date.now() };
  },
  onTouchMove(e: GestureResponderEvent) {
    if (!start) return;
    const { pageX, pageY } = e.nativeEvent;
    if (Math.abs(pageX - start.x) > MAX_MOVE || Math.abs(pageY - start.y) > MAX_MOVE) start = null;
  },
  onTouchEnd() {
    const tap = start;
    start = null;
    if (!tap || Date.now() - tap.at > MAX_TAP_MS) return;
    setTimeout(() => {
      if (fieldActiveAt < tap.at) Keyboard.dismiss();
    }, SETTLE_MS);
  },
  onTouchCancel() {
    start = null;
  },
};
