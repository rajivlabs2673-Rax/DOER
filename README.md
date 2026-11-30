# DOER

A personal study blocker for iPhone, built with React Native + Expo. It works with a **free** Apple account.

## How it works

- **Permanent Blocker** shows a warning first. If you confirm, it starts a **5-hour lock** with a live countdown. The lock can't be stopped early.
- **Shortcuts does the blocking.** DOER adds a Shortcuts action called **"Is DOER Locked?"**. A Personal Automation runs it whenever you open a distracting app and, during a lock, sends you straight back to DOER.

### One-time setup on the iPhone (Shortcuts app)
1. Automation › **+** › **App**. Pick the apps to block, select **Is Opened** and **Run Immediately**.
2. Add the action **Is DOER Locked?**.
3. Add **If** › *Is DOER Locked?* **is true**.
4. Inside the If, add **Open App** › **DOER**.

The same steps are shown in the app, with an **Open Shortcuts** button.

### Limits (free version)
- You can get around it by turning off the automation in Shortcuts. It works as a speed bump against your own habits, not a hard lock.
- Apps signed with a free Apple account **stop opening after 7 days**. Reinstall from your Mac (see below) to reset that.
- Changing the phone's clock affects the countdown.

## Project layout

```
App.tsx                               The screen: dot-matrix countdown, Permanent Blocker, setup steps
components/DotMatrix.tsx              LED-style dot text, matching the logo
assets/icon.png, assets/wordmark.png  Logo (app icon, splash, header)
scripts/build-ios.sh                  One-command build + install on the iPhone
modules/app-blocker/ios/              Native module that stores the lock end time
plugins/doer-intents/DoerIntents.swift  The "Is DOER Locked?" Shortcuts action (App Intent)
plugins/doer-intents/index.js         Config plugin that adds it to the app target
screen-time-version/                  Full Screen Time version (needs a paid Apple Developer account)
```

To change the lock length, edit `LOCK_HOURS` in `App.tsx`.

## Installing / reinstalling on your iPhone

Plug in the iPhone (unlocked), then run from the project folder:

```bash
scripts/build-ios.sh
```

It copies the project to `~/Library/Developer/DOER-build`, builds it there, installs it on the iPhone and opens it. Building straight inside Documents fails because iCloud syncs files while Xcode works. Run it again every 7 days (free-account limit). `scripts/build-ios.sh simulator` builds for the Simulator instead.

If iOS says "Untrusted Developer", go to Settings › General › VPN & Device Management and trust your Apple ID.

## Real blocking later (paid account)

`screen-time-version/` holds the version built on Apple's Screen Time frameworks (FamilyControls + ManagedSettings). It truly blocks apps with Apple's shield screen and can't be skipped from Shortcuts. It needs a paid Apple Developer Program membership ($99/year), because Apple doesn't let free accounts use Family Controls.
