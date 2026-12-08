import ActivityKit
import Foundation

/// What the lock countdown shows. The app has an identical copy
/// (modules/app-blocker/ios/LockLiveActivity.swift): ActivityKit matches the two by name,
/// so keep the name and fields the same in both.
struct DoerLockAttributes: ActivityAttributes {
  public struct ContentState: Codable, Hashable {
    var startedAt: Date
    var endsAt: Date
  }
}
