# App Blocker

A small iOS app blocker built with React Native + Expo, using Apple's own Screen Time frameworks:

| Framework | What it does here |
|---|---|
| **FamilyControls** | Asks for Screen Time permission and shows Apple's app picker (`FamilyActivityPicker`) |
| **ManagedSettings** | Applies the shield that actually blocks the chosen apps, categories and websites |
| **SwiftUI** | Hosts the picker sheet and lists the chosen apps with their real icons |

## How it works

1. **Allow Screen Time Access**: the system prompt (Face ID / passcode).
2. **Choose Apps…** opens Apple's picker. Apple gives the app opaque tokens, never app names, so your choices stay private on the device.
3. **Block Apps** switch: on applies the shield, off removes it. Opening a blocked app shows Apple's standard Screen Time shield.
4. **Permanent Blocker**: after a warning, blocks the selected apps for **5 hours**. While it runs, the switch and "Edit Apps" are locked and a live countdown shows on screen. When the countdown ends the apps unblock on their own; if the app is closed at that moment, they unblock the next time you open it.

The selection and the on/off state are saved, and the block stays in place after the app is closed or the phone restarts.

## Project layout

```
App.tsx                          The single screen (iOS grouped-list style, SF Symbols, native Switch)
modules/app-blocker/
  ios/AppBlockerModule.swift     Native module: FamilyControls + ManagedSettings + SwiftUI views
  src/AppBlockerModule.ts        Typed JS API
  src/SelectedAppsView.tsx       Native view of the selected apps
app.json                         Family Controls entitlement, iOS 16.4 minimum
```

## Running it

Screen Time APIs **only work on a real iPhone** (iOS 16.4+). In the Simulator the app opens, but the permission request fails.

`app.json` already holds the bundle ID (`com.doer.appblocker`) and your Apple team ID.

1. Plug in your iPhone and turn on Developer Mode (Settings › Privacy & Security).
2. Build and run:
   ```bash
   npx expo run:ios --device --configuration Release
   ```
   Release builds include the JavaScript, so the app keeps working after you unplug the phone. Development builds get the **Family Controls (Development)** capability automatically.

To change the lock length, edit `LOCK_HOURS` in `App.tsx`.

### Limits of the Permanent Blocker
iOS lets a user escape any Screen Time app: turning off Screen Time access for the app in Settings, or deleting the app, removes the block. Changing the phone's clock also affects the countdown.

### Shipping to TestFlight / App Store
Distribution builds need Apple to approve the Family Controls entitlement for your team. Request it at
https://developer.apple.com/contact/request/family-controls-distribution before you submit.

## Possible next steps
- Schedules (for example "block 9–5"), or unblocking exactly on time even while the app is closed: add a `DeviceActivityMonitor` extension.
- A custom shield screen: add a `ShieldConfiguration` extension.
