import ExpoModulesCore

/// Stores when the current study lock ends.
/// The "Is DOER Locked?" Shortcuts action (DoerIntents.swift in the app target)
/// reads the same value, so Shortcuts automations can send you back to DOER.
public class AppBlockerModule: Module {
  static let lockKey = "DOER.lockEndsAt"

  public func definition() -> ModuleDefinition {
    Name("AppBlocker")

    /// Starts a lock for `seconds`. A running lock is never shortened.
    /// Returns the unlock time in ms since 1970.
    Function("startLock") { (seconds: Double) -> Double in
      let newEnd = Date().timeIntervalSince1970 + max(0, seconds)
      let current = UserDefaults.standard.double(forKey: Self.lockKey)
      let end = max(current, newEnd)
      UserDefaults.standard.set(end, forKey: Self.lockKey)
      return end * 1000
    }

    /// Unlock time in ms since 1970 while locked, else nil.
    Function("getLockEndsAt") { () -> Double? in
      let end = UserDefaults.standard.double(forKey: Self.lockKey)
      guard end > Date().timeIntervalSince1970 else { return nil }
      return end * 1000
    }
  }
}
