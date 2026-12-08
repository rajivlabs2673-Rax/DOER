import ActivityKit
import Foundation

/// What the lock countdown shows. Identical copy of targets/lock-activity/DoerLockAttributes.swift:
/// ActivityKit matches the two by name, so keep the name and fields the same in both.
struct DoerLockAttributes: ActivityAttributes {
  public struct ContentState: Codable, Hashable {
    var startedAt: Date
    var endsAt: Date
  }
}

/// Keeps the Lock Screen countdown (a Live Activity) in step with the lock:
/// shows it while a lock runs, moves it if the lock is extended, removes it once unlocked.
///
/// iOS keeps a Live Activity going for up to 8 hours and then leaves it on the Lock Screen
/// for up to 4 more, so a 12-hour lock stays visible; opening DOER after 8 hours starts a fresh one.
enum LockLiveActivity {
  static func sync() {
    guard #available(iOS 16.2, *) else { return }
    let defaults = UserDefaults.standard
    let now = Date().timeIntervalSince1970
    let end = defaults.double(forKey: AppBlockerModule.lockKey)
    let start = defaults.double(forKey: AppBlockerModule.startKey)
    Task { await apply(start: start, end: end, now: now) }
  }

  @available(iOS 16.2, *)
  private static func apply(start: Double, end: Double, now: Double) async {
    let all = Activity<DoerLockAttributes>.activities
    guard end > now else {
      for activity in all { await activity.end(nil, dismissalPolicy: .immediate) }
      return
    }
    let state = DoerLockAttributes.ContentState(
      startedAt: Date(timeIntervalSince1970: start > 0 && start < end ? start : now),
      endsAt: Date(timeIntervalSince1970: end)
    )
    // At the unlock time iOS marks it stale and the view switches to "Unlocked".
    let content = ActivityContent(state: state, staleDate: state.endsAt)
    let running = all.filter { $0.activityState == .active || $0.activityState == .stale }
    if let current = running.first {
      if current.content.state != state { await current.update(content) }
      for extra in running.dropFirst() { await extra.end(nil, dismissalPolicy: .immediate) }
      return
    }
    // None running (never started, or iOS ended it after 8 hours): start a fresh one.
    for old in all { await old.end(nil, dismissalPolicy: .immediate) }
    guard ActivityAuthorizationInfo().areActivitiesEnabled else { return }
    _ = try? Activity.request(attributes: DoerLockAttributes(), content: content, pushType: nil)
  }
}
