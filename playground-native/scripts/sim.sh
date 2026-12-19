#!/bin/bash
# Drive Expo Go in the iOS Simulator, for screenshots and checks.
#   scripts/sim.sh boot              boot the simulator, install Expo Go 58, skip its onboarding
#   scripts/sim.sh metro             (re)start Metro on $PORT in the background (log: $LOG); CLEAR=1 clears its cache
#   scripts/sim.sh open [query]      relaunch the app, e.g. open 'hub=letter-shelf&hubCover'
#   scripts/sim.sh shot <name>       screenshot into $SHOTS/<name>.png
#   scripts/sim.sh burst <name> <n>  n screenshots back to back (<name>-01.png …)
#   scripts/sim.sh rss               the Expo Go process's resident memory, in MB
#   scripts/sim.sh stop              stop Metro and shut the simulator down
# Metro runs with CI=1, which doesn't watch files: run `metro` again after every edit.
# `open` terminates Expo Go first: the launch URL is read once per process, and
# the hub's dev links (src/hub/devLinks.js) live in it.
set -euo pipefail
cd "$(dirname "$0")/.."
# Its own simulator: other projects on this Mac swap the shared one's Expo Go.
UDID=${UDID:-157CA25B-A50F-41AB-BDE0-24D1B2EC994B}   # "Playground (iPhone 17 Pro)"
PORT=${PORT:-8093}
SHOTS=${SHOTS:-../.context/shots}
LOG=${LOG:-../.context/metro.log}
APP=~/.expo/ios-simulator-app-cache/Expo-Go-58.0.7.tar.app
mkdir -p "$SHOTS"

case "${1:-}" in
  boot)
    xcrun simctl boot "$UDID" 2>/dev/null || true
    xcrun simctl bootstatus "$UDID" -b >/dev/null
    xcrun simctl listapps "$UDID" 2>/dev/null | grep -q "Expo-Go-58\|host.exp.Exponent" || xcrun simctl install "$UDID" "$APP"
    # Let exp:// links open Expo Go without iOS asking first ("Open in Expo Go?").
    # A fresh device only honours this after a reboot, so reboot once when it's new.
    if ! xcrun simctl spawn "$UDID" defaults read com.apple.launchservices.schemeapproval 2>/dev/null | grep -q Exponent; then
      xcrun simctl spawn "$UDID" defaults write com.apple.launchservices.schemeapproval "com.apple.CoreSimulator.CoreSimulatorBridge-->exp" -string host.exp.Exponent
      xcrun simctl shutdown "$UDID"
      xcrun simctl boot "$UDID"
      xcrun simctl bootstatus "$UDID" -b >/dev/null
    fi
    xcrun simctl spawn "$UDID" defaults write host.exp.Exponent EXDevMenuIsOnboardingFinished -bool true
    xcrun simctl spawn "$UDID" defaults write host.exp.Exponent ExpoGoOnboardingFinished -bool true
    # Clean screenshots: no Expo Go tools button, and a 9:41 status bar.
    xcrun simctl spawn "$UDID" defaults write host.exp.Exponent EXDevMenuShowFloatingActionButton -bool false
    xcrun simctl status_bar "$UDID" override --time "9:41" --batteryState charged --batteryLevel 100 --wifiBars 3 --cellularMode notSupported 2>/dev/null || true
    echo "booted $UDID"
    ;;
  metro)
    pkill -f "expo start --port $PORT" 2>/dev/null || true
    sleep 1
    : > "$LOG"
    CI=1 nohup npx expo start --port "$PORT" ${CLEAR:+--clear} >> "$LOG" 2>&1 &
    for _ in $(seq 1 90); do
      if curl -s "http://localhost:$PORT/status" | grep -q running; then echo "metro up on $PORT"; exit 0; fi
      if grep -q "Skipping dev server\|Error:" "$LOG" 2>/dev/null; then echo "metro failed; see $LOG"; exit 1; fi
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
    echo "opened (query: ${q:-none})"
    ;;
  shot)
    xcrun simctl io "$UDID" screenshot "$SHOTS/$2.png" >/dev/null 2>&1
    echo "$SHOTS/$2.png"
    ;;
  burst)
    for i in $(seq -w 1 "${3:-8}"); do xcrun simctl io "$UDID" screenshot "$SHOTS/$2-$i.png" >/dev/null 2>&1; done
    echo "$SHOTS/$2-*.png"
    ;;
  rss)
    pid=$(pgrep -f "Devices/$UDID/.*/Expo Go$" | head -1 || true)
    [ -n "$pid" ] && ps -o rss= -p "$pid" | awk '{printf "%.0f MB\n", $1/1024}' || echo "Expo Go not running"
    ;;
  stop)
    pkill -f "expo start --port $PORT" 2>/dev/null || true
    xcrun simctl shutdown "$UDID" 2>/dev/null || true
    echo stopped
    ;;
  *)
    sed -n 2,11p "$0"; exit 1
    ;;
esac
