# Real app blocking with Screen Time

Goal: during a DOER lock (3/5/8/12h), the chosen apps and adult websites are blocked by iOS itself.
Opening a blocked app shows a DOER "Locked" screen instead of the app. The block can't be ended early,
and it ends on its own when the lock ends, even if DOER isn't open.

This replaces the Shortcuts automation. Keep the "Is DOER Locked?" action for a while as a fallback.

## Needs first (blocks everything else)

- The paid Apple Developer account (rajivlabs2673) signed in to Xcode on this Mac.
  Today only the free team 2SJN4X7JNZ is there.
- Switch `ios.appleTeamId` in app.json to the paid team.
  If `com.doer.appblocker` stays tied to the free team, pick a new bundle ID.
- An App Group, `group.com.doer.appblocker`, shared by the app and its extensions.
  The free team can't do this; the paid one can.
- The Family Controls capability (`com.apple.developer.family-controls`) on the app and on each extension.
  On a paid team it works at once for builds installed from Xcode.
  For the App Store or TestFlight, Apple must approve the "Family Controls (Distribution)" request,
  once for each bundle ID. Send that early: it can take days or weeks.

## How it works

1. **Permission**: once, in Settings, DOER asks for Screen Time access
   (`AuthorizationCenter.shared.requestAuthorization(for: .individual)`, with Face ID).
2. **Choosing apps**: Apple's app picker (`FamilyActivityPicker`) in Settings → "Blocked apps".
   It returns private tokens, not app names. Save the selection in the App Group.
3. **Starting a lock**: when a lock starts, DOER:
   - Shields the chosen apps and categories (`ManagedSettingsStore().shield.applications / applicationCategories`).
   - Turns on Apple's adult-website filter (`webContent.blockedByFilter = .auto()`)
     and blocks any sites you've listed.
   - Stops DOER being deleted during the lock (`application.denyAppRemoval = true`).
   - Starts a DeviceActivity schedule that ends at the unlock time.
4. **The lock ending**: a DeviceActivityMonitor extension
   (`intervalDidEnd`) clears every shield, even if DOER is closed.
   As a backup, the app also clears shields on launch when the lock is over.
5. **The blocked screen**: a ShieldConfiguration extension draws the DOER screen:
   the wordmark, "Locked", "Unlocks at 4:48 pm", and a single "Close" button.
   There is no way to unlock from it. A ShieldAction extension handles that button.

New targets (`@bacons/apple-targets` supports all three):
`targets/shield-config`, `targets/shield-action`, `targets/activity-monitor`.
New Swift lives in `modules/app-blocker/ios` (start/stop shields, picker view, authorization).

## Steps

1. Set up the paid team, App Group, Family Controls and a new build.
   Check that the app and the Live Activity still install.
2. Permission and the app picker in Settings, with the selection saved.
3. Shields on/off wired into the existing lock start (`extend()` in AppBlockerModule.swift) and lock end.
4. The DeviceActivityMonitor extension, for ending the lock without the app open.
5. The DOER shield screen and its action.
6. The adult-website filter and blocking DOER's deletion during a lock.
7. Test a 1-minute lock on the iPhone:
   - Blocked apps show the shield.
   - Settings → Screen Time can't remove DOER mid-lock.
   - Everything unlocks at the end with the app closed.
8. Remove the Shortcuts setup steps from Settings (or move them under "Older iPhones").

## Open questions to settle while building

- A lock started in the browser extension only reaches the iPhone when DOER opens or the Shortcuts action runs.
  Pushing it to the phone at once needs a push notification (APNs, paid account): a later step.
- Can turning off DOER's Screen Time access in Settings end a lock early?
  With `.individual` it takes Face ID; check whether `denyAppRemoval` or shielding Settings covers it.
  Don't promise "can't be undone" until tested.
- Screen Time works only on iOS 16+. The iPhone 13 and the iPad both qualify.
