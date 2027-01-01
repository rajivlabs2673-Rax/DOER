import AppIntents
import Foundation

/// Shortcuts action: "Is DOER Locked?"
/// Use it in a Personal Automation ("When <app> is opened") to jump back to DOER
/// while a study lock is running — one started on this iPhone, or (when signed in)
/// one started in DOER in a browser.
struct IsDoerLockedIntent: AppIntent {
  static let title: LocalizedStringResource = "Is DOER Locked?"
  static let description = IntentDescription("Returns true while a DOER study lock is running on this iPhone or in your browser.")

  private static let supabaseURL = "https://hlkguanglyxyuihmcjgh.supabase.co"
  // Public key: it can only call what the database allows (here: read a lock end time with a device key).
  private static let supabaseKey = "sb_publishable_ReQbNRyMRx-I3U2BRkCfTg_OOH8z7SW"

  func perform() async throws -> some IntentResult & ReturnsValue<Bool> {
    let defaults = UserDefaults.standard
    let now = Date().timeIntervalSince1970
    // So Settings can show that the automation still works (e.g. after Shortcuts is blocked).
    defaults.set(now, forKey: "DOER.lastCheckAt")
    if defaults.double(forKey: "DOER.lockEndsAt") > now {
      return .result(value: true)
    }
    guard defaults.bool(forKey: "DOER.cloudCheck"),
          let key = defaults.string(forKey: "DOER.deviceKey"), key.count >= 32,
          let endMs = await Self.remoteLockEnd(deviceKey: key)
    else {
      return .result(value: false)
    }
    let end = endMs / 1000
    guard end > now else { return .result(value: false) }
    // Remember it, so the next check (and the app) knows without the network.
    defaults.set(now, forKey: "DOER.lockStartedAt")
    defaults.set(end, forKey: "DOER.lockEndsAt")
    return .result(value: true)
  }

  /// Asks the server when the signed-in account's lock ends. Nil if offline or none.
  private static func remoteLockEnd(deviceKey: String) async -> Double? {
    guard let url = URL(string: "\(supabaseURL)/rest/v1/rpc/lock_ends_at") else { return nil }
    var request = URLRequest(url: url, timeoutInterval: 4)
    request.httpMethod = "POST"
    request.setValue(supabaseKey, forHTTPHeaderField: "apikey")
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.httpBody = try? JSONSerialization.data(withJSONObject: ["device_key": deviceKey])
    guard let (data, response) = try? await URLSession.shared.data(for: request),
          (response as? HTTPURLResponse)?.statusCode == 200,
          let text = String(data: data, encoding: .utf8)?.trimmingCharacters(in: .whitespacesAndNewlines),
          let value = Double(text)
    else { return nil }
    return value
  }
}
