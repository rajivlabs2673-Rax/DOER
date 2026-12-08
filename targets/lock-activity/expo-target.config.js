// The Lock Screen / Dynamic Island countdown that shows while a lock runs (a Live Activity).
// The app starts, updates and ends it (modules/app-blocker/ios/LockLiveActivity.swift).
// No App Group: everything the countdown needs travels with the Live Activity itself,
// which also keeps it working with free (personal team) signing.
/** @type {import('@bacons/apple-targets/app.plugin').Config} */
module.exports = {
  type: 'widget',
  name: 'DoerLockActivity',
  displayName: 'DOER',
  bundleIdentifier: '.LockActivity',
  deploymentTarget: '16.4',
  frameworks: ['SwiftUI', 'WidgetKit', 'ActivityKit'],
  images: {
    Wordmark: '../../assets/wordmark.png',
  },
};
