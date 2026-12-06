# DOER

A personal study blocker for iPhone, built with React Native + Expo. It works with a **free** Apple account.

## How it works

- **Permanent Blocker** shows a warning first. If you confirm, it asks for **3, 5, 8 or 12 hours** and starts the lock with a live countdown. The lock can't be stopped early.
- **Shortcuts does the blocking.** DOER adds a Shortcuts action called **"Is DOER Locked?"**. A Personal Automation runs it whenever you open a distracting app and, during a lock, sends you straight back to DOER.
- **Today's plan.** Write today's (or tomorrow's) tasks, tick them off and a ring fills up; 100% plays a celebration. A 14-day history shows your 100% streak.
- **Speak your plan.** Tap the mic and say what you'll do ("today the AI project, then maths project 1, and tomorrow maths project 2"). DOER splits it into to-dos on the right days; check the list, remove anything wrong, then add them. Speech is Apple's; the splitting happens on the phone, without AI or internet. You can type instead.
- **Roll-over and streak.** Unfinished to-dos from earlier days move to today. Each day you finish everything adds to the flame streak on the Today card.
- **Sync with your browsers** (optional): sign in with Google and a lock started here locks the DOER browser extension too, and a lock started in a browser locks the phone. Your to-dos and blocking settings are the same everywhere. A lock from the phone is always 5 hours.
- **Settings** (gear at the top): a four-step "Protect this iPhone" checklist (porn filter, Screen Time lock, Safari extension, blocking apps during a lock), your account, and the same blocking settings as the browser extension (categories, your own sites, YouTube mode, browser lock length, block page, test mode; locked while a lock runs).
- **Screen Time lock**: the porn filter misses fanfic and story sites (AO3, Wattpad, FanFiction.net, Fanfix…). Settings lists them with copy buttons to add to Screen Time › Content & Privacy Restrictions › Web Content › Limit Adult Websites › Never Allow, which works in every app. A Screen Time passcode someone else holds makes it permanent. Apps can't set this themselves without a paid developer account.
- **Porn filter for the whole iPhone**: Settings › Install porn filter downloads a DNS profile (served by the `dns-profile` function in the DOER-Extension project) that points the phone at CleanBrowsing's free Adult Filter over encrypted DNS. Porn sites then don't load in Chrome, Safari or any app, all the time. Install it from Settings › General › VPN & Device Management.
- **Chrome during a lock**: Chrome on iPhone can't run extensions, so add Chrome to the Shortcuts automation like any other app.
- **Websites in Safari**: install the "DOER Lock In" Safari extension (from the DOER-Extension project, `scripts/build-safari-ios.sh`) to block distracting and adult sites in Safari during a lock.

### One-time setup on the iPhone (Shortcuts app)
1. Automation › **+** › **App**. Pick the apps to block, select **Is Opened** and **Run Immediately**.
2. Add the action **Is DOER Locked?**.
3. Add **If** › *Is DOER Locked?* **is true**.
4. Inside the If, add **Open App** › **DOER**.

The same steps are shown in the app's Settings, with an **Open Shortcuts** button. Include Chrome and X in the apps you pick.

### Limits (free version)
- You can get around it by turning off the automation in Shortcuts. It works as a speed bump against your own habits, not a hard lock.
- Apps signed with a free Apple account **stop opening after 7 days**. Reinstall from your Mac (see below) to reset that.
- Changing the phone's clock affects the countdown.

## Project layout

```
src/app/_layout.tsx                   Native tab bar (Home, Calendar), sync, roll-over, streak
src/app/index.tsx                     Home: dot-matrix countdown, Permanent Blocker, today’s to-dos
components/DotMatrix.tsx              LED-style dot text, matching the logo
src/app/calendar.tsx                  Today, plan tomorrow, last 14 days (Swift Charts)
components/TaskRows.tsx               Native SwiftUI to-do rows: swipe to delete, tap to edit, hold for menu
components/ProgressRing.tsx, Celebration.tsx  Progress ring and the 100% celebration
lib/sync.ts                           Google sign-in and lock/to-do/settings sync (Supabase project "DOER")
lib/settings.ts                       Blocking settings shared with the browser extension
components/Settings.tsx               The Settings screen
components/SmartPlan.tsx, lib/smartPlan.ts  Speak your plan: voice → to-dos
lib/planAI.ts                              Claude reads the plan (plan-voice Edge Function; offline fallback above)
components/Glass.tsx                  Liquid Glass buttons (iOS 26+)
lib/streak.ts                         Daily streak
lib/tasks.ts                          Local to-do storage
assets/icon.png, assets/wordmark.png  Logo (app icon, splash, header)
scripts/build-ios.sh                  One-command build + install on the iPhone
modules/app-blocker/ios/              Native module that stores the lock end time
plugins/doer-intents/DoerIntents.swift  The "Is DOER Locked?" Shortcuts action (App Intent)
plugins/doer-intents/index.js         Config plugin that adds it to the app target
screen-time-version/                  Full Screen Time version (needs a paid Apple Developer account)
lib/links.ts                          Website, privacy and support links (Settings › About)
website/                              The DOER website (landing page, privacy policy, support)
docs/                                 The built website that GitHub Pages serves (don't edit by hand)
```

## Website

Live at https://doer-rosy.vercel.app/ (privacy policy at `/privacy/`, support at `/support/`), on Vercel.
A copy is also served by GitHub Pages at https://rajivlabs2673-rax.github.io/DOER/ from `docs/`.
It's a small React + Motion site in `website/`, pre-rendered to plain HTML. To change it:

```bash
cd website
npm install
npm run dev      # preview while editing
npm run build    # rebuilds docs/; commit and push docs/ to publish
```

Store links, the contact address and the policy date are in `website/src/config.js`.

The lock lengths are `LOCK_LENGTHS` in `lib/settings.ts` (keep them the same as the extension).

## Installing / reinstalling on your iPhone

Plug in the iPhone (unlocked), then run from the project folder:

```bash
scripts/build-ios.sh
```

It copies the project to `~/Library/Developer/DOER-build`, builds it there, installs it on the iPhone and opens it. Building straight inside Documents fails because iCloud syncs files while Xcode works. Run it again every 7 days (free-account limit). `scripts/build-ios.sh simulator` builds for the Simulator instead.

If iOS says "Untrusted Developer", go to Settings › General › VPN & Device Management and trust your Apple ID.

## Real blocking later (paid account)

`screen-time-version/` holds the version built on Apple's Screen Time frameworks (FamilyControls + ManagedSettings). It truly blocks apps with Apple's shield screen and can't be skipped from Shortcuts. It needs a paid Apple Developer Program membership ($99/year), because Apple doesn't let free accounts use Family Controls.
