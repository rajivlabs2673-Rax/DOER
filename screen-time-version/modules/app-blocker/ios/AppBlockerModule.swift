import ExpoModulesCore
import FamilyControls
import ManagedSettings
import SwiftUI

/// Bridges Apple's Screen Time frameworks to JavaScript:
/// - FamilyControls: authorization + the system app picker
/// - ManagedSettings: applying / removing the shield (the actual "block")
public class AppBlockerModule: Module {
  public func definition() -> ModuleDefinition {
    Name("AppBlocker")

    // MARK: Authorization

    Function("getAuthorizationStatus") { () -> String in
      Self.statusString(AuthorizationCenter.shared.authorizationStatus)
    }

    AsyncFunction("requestAuthorization") { () async throws -> String in
      try await AuthorizationCenter.shared.requestAuthorization(for: .individual)
      return Self.statusString(AuthorizationCenter.shared.authorizationStatus)
    }

    // MARK: Selection

    AsyncFunction("presentPicker") { (promise: Promise) in
      if Lock.isActive {
        promise.reject("E_LOCKED", "Apps are locked by Permanent Blocker until the countdown ends.")
        return
      }
      guard let presenter = Self.topViewController() else {
        promise.reject("E_NO_VIEW", "Could not find a view controller to present the picker from.")
        return
      }

      let picker = PickerSheet(
        initial: SelectionStore.load(),
        onFinish: { selection in
          presenter.dismiss(animated: true)
          if let selection {
            SelectionStore.save(selection)
            // Keep an active block in sync with the new selection.
            if BlockState.isBlocking { Shield.apply(selection) }
          }
          promise.resolve(Self.summary(SelectionStore.load()))
        }
      )
      let host = UIHostingController(rootView: picker)
      host.isModalInPresentation = true
      presenter.present(host, animated: true)
    }
    .runOnQueue(.main)

    Function("getSelectionSummary") { () -> [String: Int] in
      Self.summary(SelectionStore.load())
    }

    // MARK: Blocking

    Function("startBlocking") { () -> Bool in
      let selection = SelectionStore.load()
      guard Self.summary(selection)["total"] ?? 0 > 0 else { return false }
      Shield.apply(selection)
      BlockState.isBlocking = true
      return true
    }

    /// Returns false (and keeps the block) while a Permanent Blocker lock is running.
    Function("stopBlocking") { () -> Bool in
      if Lock.isActive { return false }
      Shield.clear()
      BlockState.isBlocking = false
      Lock.endsAt = nil
      return true
    }

    Function("isBlocking") { () -> Bool in
      Lock.expireIfNeeded()
      return BlockState.isBlocking
    }

    // MARK: Permanent Blocker (blocks the selection and locks it for a fixed time)

    /// Blocks the selected apps and locks them for `seconds`.
    /// Returns the unlock time in ms since 1970, or nil if nothing is selected.
    Function("startPermanentBlock") { (seconds: Double) -> Double? in
      let selection = SelectionStore.load()
      guard Self.summary(selection)["total"] ?? 0 > 0, seconds > 0 else { return nil }
      Shield.apply(selection)
      BlockState.isBlocking = true
      // Never shorten a lock that is already running.
      let newEnd = Date().addingTimeInterval(seconds)
      if let current = Lock.endsAt, current > newEnd { return current.timeIntervalSince1970 * 1000 }
      Lock.endsAt = newEnd
      return newEnd.timeIntervalSince1970 * 1000
    }

    /// Unlock time in ms since 1970 while a lock is running, else nil.
    /// When the time is up, this also removes the block.
    Function("getLockEndsAt") { () -> Double? in
      Lock.expireIfNeeded()
      return Lock.endsAt.map { $0.timeIntervalSince1970 * 1000 }
    }

    // MARK: Native view that shows the selected apps' real icons

    View(SelectedAppsView.self) {
      Prop("revision") { (view: SelectedAppsView, _: Int) in
        view.reload()
      }
    }
  }

  // MARK: Helpers

  static func statusString(_ status: AuthorizationStatus) -> String {
    switch status {
    case .approved: return "approved"
    case .denied: return "denied"
    case .notDetermined: return "notDetermined"
    @unknown default: return "notDetermined"
    }
  }

  static func summary(_ selection: FamilyActivitySelection) -> [String: Int] {
    let apps = selection.applicationTokens.count
    let categories = selection.categoryTokens.count
    let websites = selection.webDomainTokens.count
    return ["apps": apps, "categories": categories, "websites": websites, "total": apps + categories + websites]
  }

  static func topViewController() -> UIViewController? {
    let scene = UIApplication.shared.connectedScenes
      .compactMap { $0 as? UIWindowScene }
      .first { $0.activationState == .foregroundActive }
    var top = scene?.windows.first { $0.isKeyWindow }?.rootViewController
    while let presented = top?.presentedViewController { top = presented }
    return top
  }
}

// MARK: - Persistence

enum SelectionStore {
  private static let key = "AppBlocker.selection"

  static func load() -> FamilyActivitySelection {
    guard
      let data = UserDefaults.standard.data(forKey: key),
      let selection = try? JSONDecoder().decode(FamilyActivitySelection.self, from: data)
    else { return FamilyActivitySelection() }
    return selection
  }

  static func save(_ selection: FamilyActivitySelection) {
    if let data = try? JSONEncoder().encode(selection) {
      UserDefaults.standard.set(data, forKey: key)
    }
  }
}

enum BlockState {
  private static let key = "AppBlocker.isBlocking"
  static var isBlocking: Bool {
    get { UserDefaults.standard.bool(forKey: key) }
    set { UserDefaults.standard.set(newValue, forKey: key) }
  }
}

enum Lock {
  private static let key = "AppBlocker.lockEndsAt"

  static var endsAt: Date? {
    get {
      let t = UserDefaults.standard.double(forKey: key)
      return t > 0 ? Date(timeIntervalSince1970: t) : nil
    }
    set { UserDefaults.standard.set(newValue?.timeIntervalSince1970 ?? 0, forKey: key) }
  }

  static var isActive: Bool {
    guard let endsAt else { return false }
    return endsAt > Date()
  }

  /// When the countdown has finished, lift the lock and unblock the apps.
  static func expireIfNeeded() {
    guard let endsAt, endsAt <= Date() else { return }
    self.endsAt = nil
    Shield.clear()
    BlockState.isBlocking = false
  }
}

// MARK: - Shield (ManagedSettings)

enum Shield {
  private static let store = ManagedSettingsStore()

  static func apply(_ selection: FamilyActivitySelection) {
    store.shield.applications = selection.applicationTokens.isEmpty ? nil : selection.applicationTokens
    store.shield.applicationCategories = selection.categoryTokens.isEmpty
      ? nil : .specific(selection.categoryTokens)
    store.shield.webDomains = selection.webDomainTokens.isEmpty ? nil : selection.webDomainTokens
    store.shield.webDomainCategories = selection.categoryTokens.isEmpty
      ? nil : .specific(selection.categoryTokens)
  }

  static func clear() {
    store.clearAllSettings()
  }
}

// MARK: - SwiftUI picker sheet

struct PickerSheet: View {
  @State private var selection: FamilyActivitySelection
  let onFinish: (FamilyActivitySelection?) -> Void

  init(initial: FamilyActivitySelection, onFinish: @escaping (FamilyActivitySelection?) -> Void) {
    _selection = State(initialValue: initial)
    self.onFinish = onFinish
  }

  var body: some View {
    NavigationStack {
      FamilyActivityPicker(selection: $selection)
        .navigationTitle("Choose Apps")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
          ToolbarItem(placement: .cancellationAction) {
            Button("Cancel") { onFinish(nil) }
          }
          ToolbarItem(placement: .confirmationAction) {
            Button("Done") { onFinish(selection) }.fontWeight(.semibold)
          }
        }
    }
  }
}

// MARK: - Selected apps view (icons + names come from the system; tokens are opaque)

final class SelectedAppsModel: ObservableObject {
  @Published var selection = SelectionStore.load()
}

struct SelectedAppsList: View {
  @ObservedObject var model: SelectedAppsModel

  var body: some View {
    let apps = Array(model.selection.applicationTokens)
    let categories = Array(model.selection.categoryTokens)
    let websites = Array(model.selection.webDomainTokens)

    VStack(alignment: .leading, spacing: 0) {
      ForEach(apps, id: \.self) { token in
        row { Label(token) }
      }
      ForEach(categories, id: \.self) { token in
        row { Label(token) }
      }
      ForEach(websites, id: \.self) { token in
        row { Label(token) }
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
  }

  private func row<Content: View>(@ViewBuilder _ content: () -> Content) -> some View {
    VStack(spacing: 0) {
      content()
        .labelStyle(.titleAndIcon)
        .font(.body)
        .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
        .padding(.horizontal, 16)
      Divider().padding(.leading, 16)
    }
  }
}

final class SelectedAppsView: ExpoView {
  private let model = SelectedAppsModel()
  private lazy var host = UIHostingController(rootView: SelectedAppsList(model: model))

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    host.view.backgroundColor = .clear
    addSubview(host.view)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    host.view.frame = bounds
  }

  func reload() {
    model.selection = SelectionStore.load()
  }
}
