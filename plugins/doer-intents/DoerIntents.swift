import AppIntents
import Foundation

/// Shortcuts action: "Is DOER Locked?"
/// Use it in a Personal Automation ("When <app> is opened") to jump back to DOER
/// while a study lock is running.
struct IsDoerLockedIntent: AppIntent {
  static let title: LocalizedStringResource = "Is DOER Locked?"
  static let description = IntentDescription("Returns true while a DOER study lock is running.")

  func perform() async throws -> some IntentResult & ReturnsValue<Bool> {
    let end = UserDefaults.standard.double(forKey: "DOER.lockEndsAt")
    return .result(value: end > Date().timeIntervalSince1970)
  }
}
