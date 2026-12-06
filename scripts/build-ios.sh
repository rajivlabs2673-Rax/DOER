#!/bin/zsh
# Builds DOER outside iCloud-synced Documents (iCloud breaks Xcode builds there)
# and installs it on the iPhone.
#
#   scripts/build-ios.sh            build + install on the iPhone
#   scripts/build-ios.sh simulator  build for the Simulator (prints the .app path)
set -euo pipefail
export LANG=en_US.UTF-8

SRC="$(cd "$(dirname "$0")/.." && pwd)"
WORK="$HOME/Library/Developer/DOER-build"
OUT="$WORK/.xcode"
MODE="${1:-device}"
IPHONE="${DOER_IPHONE:-00008110-001661DE0AEB601E}"

echo "› Copying project to $WORK"
mkdir -p "$WORK"
rsync -a --delete \
  --exclude /node_modules --exclude /ios --exclude /.git --exclude /.expo \
  --exclude /screen-time-version --exclude /.xcode \
  "$SRC/" "$WORK/"

cd "$WORK"
echo "› Installing packages"
npm install --no-audit --no-fund --loglevel=error
echo "› Generating iOS project"
npx expo prebuild -p ios --no-install >/dev/null
(cd ios && pod install >/dev/null)

COMMON=(-workspace ios/DOER.xcworkspace -scheme DOER -configuration Release
  -derivedDataPath "$OUT" SYMROOT="$OUT/Build/Products" OBJROOT="$OUT/Build/Intermediates.noindex")

if [[ "$MODE" == "simulator" ]]; then
  echo "› Building for Simulator"
  xcodebuild "${COMMON[@]}" -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' \
    CODE_SIGNING_ALLOWED=NO build -quiet
  echo "$OUT/Build/Products/Release-iphonesimulator/DOER.app"
  exit 0
fi

echo "› Building for iPhone"
xcodebuild "${COMMON[@]}" -destination "id=$IPHONE" -allowProvisioningUpdates -allowProvisioningDeviceRegistration build -quiet
echo "› Installing on iPhone"
xcrun devicectl device install app --device "$IPHONE" "$OUT/Build/Products/Release-iphoneos/DOER.app" >/dev/null
xcrun devicectl device process launch --terminate-existing --device "$IPHONE" com.doer.appblocker >/dev/null
echo "✓ DOER is installed and open on your iPhone"
