#!/bin/bash
# Drive Expo Go in the iOS Simulator for screenshots.
#   scripts/sim.sh boot              boot the simulator, install Expo Go 58, skip its onboarding
#   scripts/sim.sh metro             (re)start Metro on $PORT in the background (log: $LOG); CLEAR=1 to clear its cache
#   scripts/sim.sh open [query]      open the app, e.g. open 'open=0.42&s=2'
#   scripts/sim.sh shot <name>       screenshot into $SHOTS/<name>.png
#   scripts/sim.sh burst <name> <n>  n screenshots back to back (<name>-01.png …)
#   scripts/sim.sh stop              stop Metro and shut the simulator down
# Metro runs with CI=1, which doesn't watch files: run `metro` again after every edit.
set -euo pipefail
cd "$(dirname "$0")/.."
# its own simulator (iPhone 17 Pro): other projects on this Mac swap the shared one's Expo Go
UDID=${UDID:-C183B03B-58FC-4B84-80F8-745F878049A6}   # "Letter Shelf (iPhone 17 Pro)"
PORT=${PORT:-8099}
SHOTS=${SHOTS:-../.context/shots}
LOG=${LOG:-../.context/metro.log}
APP=~/.expo/ios-simulator-app-cache/Expo-Go-58.0.7.tar.app
mkdir -p "$SHOTS"

case "${1:-}" in
  boot)
    xcrun simctl boot "$UDID" 2>/dev/null || true
    xcrun simctl bootstatus "$UDID" -b >/dev/null
    # Expo Go 58 for SDK 58 (an older one, put there by another project, can't open this one)
    xcrun simctl listapps "$UDID" 2>/dev/null | grep -q "Expo-Go-58" || xcrun simctl install "$UDID" "$APP"
    # let exp:// links open Expo Go without iOS asking first ("Open in Expo Go?")
    xcrun simctl spawn "$UDID" defaults write com.apple.launchservices.schemeapproval "com.apple.CoreSimulator.CoreSimulatorBridge-->exp" -string host.exp.Exponent
    xcrun simctl spawn "$UDID" defaults write host.exp.Exponent EXDevMenuIsOnboardingFinished -bool true
    xcrun simctl spawn "$UDID" defaults write host.exp.Exponent ExpoGoOnboardingFinished -bool true
    # clean screenshots: no Expo Go tools button, and a 9:41 status bar
    xcrun simctl spawn "$UDID" defaults write host.exp.Exponent EXDevMenuShowFloatingActionButton -bool false
    xcrun simctl status_bar "$UDID" override --time "9:41" --batteryState charged --batteryLevel 100 --wifiBars 3 --cellularMode notSupported 2>/dev/null || true
    echo "booted $UDID"
    ;;
  metro)
    pkill -f "expo start --port $PORT" 2>/dev/null || true
    sleep 1
    : > "$LOG"
    # (CLEAR=1 clears Metro's cache: after a dependency change)
    CI=1 nohup npx expo start --port "$PORT" ${CLEAR:+--clear} >> "$LOG" 2>&1 &
    for _ in $(seq 1 60); do
      if curl -s "http://localhost:$PORT/status" | grep -q running; then echo "metro up on $PORT"; exit 0; fi
      sleep 1
    done
    echo "metro did not come up; see $LOG"; exit 1
    ;;
  open)
    xcrun simctl terminate "$UDID" host.exp.Exponent 2>/dev/null || true
    q=${2:-}
    url="exp://127.0.0.1:$PORT"
    [ -n "$q" ] && url="$url/--/?$q"
    xcrun simctl openurl "$UDID" "$url"
    echo "opened $url"
    ;;
  shot)
    xcrun simctl io "$UDID" screenshot "$SHOTS/$2.png" >/dev/null 2>&1
    echo "$SHOTS/$2.png"
    ;;
  burst)
    for i in $(seq -w 1 "${3:-8}"); do xcrun simctl io "$UDID" screenshot "$SHOTS/$2-$i.png" >/dev/null 2>&1; done
    echo "$SHOTS/$2-*.png"
    ;;
  stop)
    pkill -f "expo start --port $PORT" 2>/dev/null || true
    xcrun simctl shutdown "$UDID" 2>/dev/null || true
    echo stopped
    ;;
  *)
    sed -n 2,9p "$0"; exit 1
    ;;
esac
