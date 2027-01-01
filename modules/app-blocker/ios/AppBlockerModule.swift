import ExpoModulesCore
import Foundation
import Security
import UIKit

/// Stores the study lock and a little app data.
/// The "Is DOER Locked?" Shortcuts action (DoerIntents.swift in the app target)
/// reads the same lock values, so Shortcuts automations can send you back to DOER.
public class AppBlockerModule: Module {
  static let lockKey = "DOER.lockEndsAt"          // seconds since 1970
  static let startKey = "DOER.lockStartedAt"      // seconds since 1970
  static let deviceKeyKey = "DOER.deviceKey"      // random secret for the Shortcuts action
  static let storePrefix = "DOER.kv."             // app data (sign-in session, tasks)

  public func definition() -> ModuleDefinition {
    Name("AppBlocker")

    /// Starts a lock for `seconds`. A running lock is never shortened.
    /// Returns the unlock time in ms since 1970.
    Function("startLock") { (seconds: Double) -> Double in
      let now = Date().timeIntervalSince1970
      return Self.extend(start: now, end: now + max(0, seconds)) * 1000
    }

    /// Applies a lock that started elsewhere (e.g. in a browser). Never shortens a running lock.
    /// Times are ms since 1970. Returns the unlock time in ms.
    Function("applyLock") { (startedAtMs: Double, endsAtMs: Double) -> Double in
      return Self.extend(start: startedAtMs / 1000, end: endsAtMs / 1000) * 1000
    }

    /// Unlock time in ms since 1970 while locked, else nil.
    Function("getLockEndsAt") { () -> Double? in
      let end = UserDefaults.standard.double(forKey: Self.lockKey)
      guard end > Date().timeIntervalSince1970 else { return nil }
      return end * 1000
    }

    /// When the current (or last) lock started, in ms since 1970, else nil.
    Function("getLockStartedAt") { () -> Double? in
      let start = UserDefaults.standard.double(forKey: Self.startKey)
      return start > 0 ? start * 1000 : nil
    }

    /// When the "Is DOER Locked?" action last ran, in ms since 1970, else nil.
    Function("getLastCheckAt") { () -> Double? in
      let at = UserDefaults.standard.double(forKey: "DOER.lastCheckAt")
      return at > 0 ? at * 1000 : nil
    }

    /// Shows, moves or removes the Lock Screen countdown to match the lock. Call when the app opens.
    Function("syncLiveActivity") {
      LockLiveActivity.sync()
    }

    /// Random secret the Shortcuts action uses to ask the server about browser locks.
    Function("getDeviceKey") { () -> String in
      if let key = UserDefaults.standard.string(forKey: Self.deviceKeyKey), key.count >= 32 {
        return key
      }
      var bytes = [UInt8](repeating: 0, count: 32)
      if SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes) != errSecSuccess {
        bytes = (0..<32).map { _ in UInt8.random(in: 0...255) }
      }
      let key = bytes.map { String(format: "%02x", $0) }.joined()
      UserDefaults.standard.set(key, forKey: Self.deviceKeyKey)
      return key
    }

    /// Tells the Shortcuts action whether to ask the server (only when signed in).
    Function("setCloudCheck") { (on: Bool) in
      UserDefaults.standard.set(on, forKey: "DOER.cloudCheck")
    }

    Function("getItem") { (key: String) -> String? in
      UserDefaults.standard.string(forKey: Self.storePrefix + key)
    }

    Function("setItem") { (key: String, value: String) in
      UserDefaults.standard.set(value, forKey: Self.storePrefix + key)
    }

    Function("removeItem") { (key: String) in
      UserDefaults.standard.removeObject(forKey: Self.storePrefix + key)
    }

    /// Puts text on the clipboard (used to paste sites into Screen Time).
    Function("copyText") { (text: String) in
      DispatchQueue.main.async { UIPasteboard.general.string = text }
    }
  }

  /// Sets the lock to end at `end` unless the current one ends later. Returns the end time (seconds).
  static func extend(start: Double, end: Double) -> Double {
    let defaults = UserDefaults.standard
    let now = Date().timeIntervalSince1970
    let current = defaults.double(forKey: lockKey)
    guard end > current else { return current }
    // A new lock (none running) gets a new start time; an extended one keeps its start.
    if current <= now {
      defaults.set(min(start, now), forKey: startKey)
    }
    defaults.set(end, forKey: lockKey)
    LockLiveActivity.sync()
    return end
  }
}
