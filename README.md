# DOER

DOER 2 is an app for all your goals, built with React Native + Expo. It works with a **free** Apple account.
One goal is the main goal and comes first every day; the others wait on the Goals tab until you resume them.

## DOER 2

- **Today:** **Start My Day** (a live clock of the time since you started and the time left until bedtime; 12:30 AM unless you change it for that night), the main goal's next fixed date with the days left, today's progress ring and streak, **Must do** (the daily minimum, then the next task of your plan), **Pushed again** (anything rolled over 3 or more times), **Mine** (your own to-dos, typed or spoken), **Body** (your gym week, which swipes sideways; tap a day to change it, tap a number to log a run), and the lock. Tap a to-do to edit it; swipe it to delete it or move it to tomorrow.
- **Goals:** two views. **All goals** lists every goal with its deadline and days left, and the main goal's tasks done and forecast; tap one to edit it. **Plan** shows the main goal's practicals and papers as cards, soonest first: swipe, tap one, and its tasks appear below to tick or put on Today. Marks from timed papers sit beside an 85% checkpoint.
- **Log:** written by itself. This week's tasks done, gym days, runs and daily-minimum days; the last 7 days; the most-pushed tasks; marks from timed papers.
- **Streak:** days the daily minimum was done, with one missed day a week forgiven.
- **Fresh start:** shown once on the first open (and in Settings). It clears every old to-do, streak day and log on the phone, and, if you're signed in, in your account too, so the browser extension starts clean. Goals and the plan stay.
- **Claude controls the plan from chat** by writing to the `goals` and `plan_items` tables in Supabase; the app picks changes up live (realtime) and on every sync. Must-dos are normal to-dos with `source = 'claude'`, so they show in the browser extension too. Everything Claude sets can be edited or deleted in the app.
- Goals and plans come from your account (written by Claude, or added on the Goals tab); nothing personal is in the code.
- The database changes are in `supabase/011_doer_v2_goals.sql`. Until they're applied, the app still works and syncs to-dos as before.

## How the lock works

- **Permanent Blocker** shows a warning first. If you confirm, it asks for **3, 5, 8 or 12 hours** and starts the lock with a live countdown. The lock can't be stopped early.
- **Shortcuts does the blocking.** DOER adds a Shortcuts action called **"Is DOER Locked?"**. A Personal Automation runs it whenever you open a distracting app and, during a lock, sends you straight back to DOER.
- **Today's plan.** Write today's (or tomorrow's) tasks, tick them off and a ring fills up; 100% plays a celebration. A 14-day history shows your 100% streak.
- **Speak your plan.** Tap the mic and say what you'll do ("today the AI project, then maths project 1, and tomorrow maths project 2"). DOER splits it into to-dos on the right days; check the list, remove anything wrong, then add them. Speech is Apple's; the splitting happens on the phone, without AI or internet. You can type instead.
- **Roll-over and streak.** Unfinished to-dos from earlier days move to today. Each day you finish everything adds to the flame streak on the Today card.
- **Sync with your browsers** (optional): sign in with Google and a lock started here locks the DOER browser extension too, and a lock started in a browser locks the phone. Your to-dos and blocking settings are the same everywhere. A lock from the phone is always 5 hours.
- **Settings** (gear at the top): a six-step "Protect this iPhone" checklist (browsers, Safari extension, porn filter, blocking apps during a lock, blocking the Shortcuts app, Screen Time passcode), your account, and the same blocking settings as the browser extension (categories including Google Search, your own sites, YouTube mode, browser lock length, block page, test mode; locked while a lock runs).
- **Screen Time lock**: the porn filter misses fanfic and story sites (AO3, Wattpad, FanFiction.net, Fanfix…). Settings lists them with copy buttons to add to Screen Time › Content & Privacy Restrictions › Web Content › Limit Adult Websites › Never Allow, which works in every app. A Screen Time passcode someone else holds makes it permanent. Apps can't set this themselves without a paid developer account.
- **Porn filter for the whole iPhone**: Settings › Install porn filter downloads a DNS profile (served by the `dns-profile` function in the DOER-Extension project) that points the phone at CleanBrowsing's free Adult Filter over encrypted DNS. Porn sites then don't load in Chrome, Safari or any app, all the time. Install it from Settings › General › VPN & Device Management.
- **Chrome during a lock**: Chrome on iPhone can't run extensions, so add Chrome to the Shortcuts automation like any other app.
- **Websites in Safari**: install the "DOER Lock In" Safari extension (from the DOER-Extension project, `scripts/build-safari-ios.sh`) to block distracting and adult sites in Safari during a lock.

### One-time setup on the iPhone (Shortcuts app)
1. Tap **+** › **Edit** › **Automation** › **App** (*When App is Opened*). Pick the apps to block, and **Settings**, so Screen Time and the clock can't be changed during a lock.
2. Add the action **Is DOER Locked?**.
3. Add **If** › *Is DOER Locked?* **is true**.
4. Inside the If, add **Open App** › **DOER**.
5. In Settings › Screen Time › Apps and Websites, move **Shortcuts** to **Blocked**, then set a passcode from DOER's vault.

The same steps are shown in the app's Settings, with an **Open Shortcuts** button. Include Chrome and X in the apps you pick.

### Limits (free version)
- DOER can't block apps itself: Apple refuses the Family Controls capability for free (personal) teams, and Shortcuts can't be picked in an app automation. So Screen Time blocks the Shortcuts app (Apps and Websites › Blocked, all the time, not only during a lock) and DOER's passcode vault keeps the passcode, which never shows during a lock. Without the passcode, this is only a speed bump.
- Settings › Block the Shortcuts app shows when the automation last ran, to check it still works with Shortcuts blocked.
- Apps signed with a free Apple account **stop opening after 7 days**. Reinstall from your Mac (see below) to reset that.
- Changing the phone's clock affects the countdown.

## Project layout

```
src/app/_layout.tsx                   Native tab bar (Today, Goals, Log), sync, roll-over, streak
src/app/index.tsx                     Today: Start My Day, next date, to-dos, body, lock
components/DotMatrix.tsx              LED-style dot text, matching the logo
src/app/goals.tsx, log.tsx            Goals (all goals, plan) and the Log
components/TaskRows.tsx               To-do rows: swipe to delete or move, tap to edit, hold for menu
components/Page.tsx                   The tabs' shared page, cards, ticks and bars
components/MyDayCard.tsx, lib/myDay.ts  Start My Day clock and bedtime
components/BodySection.tsx            Gym week and run log on Today
components/GoalSheet.tsx              Add or edit a goal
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
