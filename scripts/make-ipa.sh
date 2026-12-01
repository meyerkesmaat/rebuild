#!/usr/bin/env bash
# Builds Rebuild.ipa for SideStore/AltStore on a Mac (Xcode required). Run from the repo root: npm run ios:ipa
# The .ipa is unsigned: SideStore/AltStore sign it with your Apple ID when you install it.
set -euo pipefail
cd "$(dirname "$0")/.."

echo "1/3 Building the app bundle…"
npx vite build --mode native
npx cap sync ios

echo "2/3 Compiling the iOS app (Release)…"
rm -rf ios/App/build
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Release \
  -sdk iphoneos -destination "generic/platform=iOS" -derivedDataPath ios/App/build \
  CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY="" -quiet build

echo "3/3 Packaging Rebuild.ipa…"
APP="ios/App/build/Build/Products/Release-iphoneos/App.app"
[ -d "$APP" ] || { echo "Build output not found at $APP"; exit 1; }
STAGE="$(mktemp -d)"
mkdir -p "$STAGE/Payload"
cp -R "$APP" "$STAGE/Payload/"
rm -f Rebuild.ipa
(cd "$STAGE" && zip -qry "$OLDPWD/Rebuild.ipa" Payload)
rm -rf "$STAGE"
echo "Done: $(pwd)/Rebuild.ipa"
echo "AirDrop it to your iPhone (or save it to iCloud Drive) and open it with SideStore."
