#!/bin/bash
# Records the explainer's phone media from the real app, on Letter Shelf's own simulator
# (scripts/sim.sh: its own device, its own Metro on 8099 — never 8081).
#   learn/scripts/record.sh            clips, then stills
#   learn/scripts/record.sh clips      only the demo loops
#   learn/scripts/record.sh stills     only the stills
#   learn/scripts/record.sh still <name> <query> [wait]   one still again
# Raw captures go to ../.context/learn-raw (outside the page); learn/scripts/encode.sh makes the
# page's media from them. Stops Metro and the simulator at the end.
set -uo pipefail
cd "$(dirname "$0")/../.."   # letter-shelf/
UDID=C183B03B-58FC-4B84-80F8-745F878049A6
OUT=../.context/learn-raw
export LOG=../.context/metro-learn.log
SIM=scripts/sim.sh
mkdir -p "$OUT"

say() { echo "[record $(date +%T)] $*"; }

start() {
  $SIM boot || exit 1
  $SIM metro || exit 1
  # the first open builds the bundle: wait for it (bounded), then let the app bake
  $SIM open '' >/dev/null
  for _ in $(seq 1 180); do
    grep -q "iOS Bundled" "$LOG" && break
    grep -qE "Skipping dev server|EADDRINUSE" "$LOG" && { say "metro problem, see $LOG"; break; }
    sleep 1
  done
  grep -q "iOS Bundled" "$LOG" || { say "bundle never built"; $SIM stop; exit 1; }
  sleep 14
}

clip() { # name query seconds
  $SIM open "$2" >/dev/null
  sleep 8
  xcrun simctl io "$UDID" recordVideo --codec=h264 --mask=ignored --force "$OUT/$1.mov" 2>"$OUT/$1.rec.log" &
  local pid=$!
  sleep "$3"
  kill -INT "$pid" 2>/dev/null
  wait "$pid" 2>/dev/null
  say "clip $1: $(ls -la "$OUT/$1.mov" 2>/dev/null | awk '{print $5}') bytes"
}

still() { # name query [wait]
  $SIM open "$2" >/dev/null
  sleep "${3:-10}"
  xcrun simctl io "$UDID" screenshot "$OUT/$1.png" >/dev/null 2>&1
  say "still $1"
}

clips() {
  clip flip 'demo=flip' 17
  clip open 'demo=open' 17
  clip lift 'demo=lift' 11
  clip switch 'demo=switch' 16
  clip scrub 'demo=scrub' 12
}

stills() {
  still rest ''
  still strips 'debug=strips'
  still strips-open 'open=600&debug=strips'
  still front 'id=amara'
  still back 'id=amara&back'
  still back-flap 'id=amara&back&flap=0.45'
  still out 'id=amara&out=300&flap=0.4'
  still read-top 'id=amara&read=0'
  still read-fold 'id=hana&read=230'
  still letter-typed 'id=theo&read=0'
  still letter-stationery 'id=amara&read=0'
  still letter-receipt 'id=juniper&read=0'
  still letter-letterhead 'id=larkspur&read=0'
  still letter-newsletter 'id=kettle&read=0'
  still swipe 'swipe=-0.35'
  still shred-1 'shred=0.12&dir=-1' 6
  still shred-2 'shred=0.4&dir=-1' 6
  still shred-3 'shred=0.9&dir=-1' 6
  still ruler 'ruler&scrub=10.4' 12
  still corner 'dial=1'
  still corner-ruler 'dial=1&ruler' 12
  still cat-social 'cat=social'
  still cat-updates 'cat=updates'
  still cat-promotions 'cat=promotions'
  still stack 'zoom=1&s=4.5'
  still stack-half 'zoom=0.5'
  still curl 'curl=0.8'
  still panel 'panel'
  still light 'light'
  for n in 2 3 4 5 6 7; do still "type-$n" "envelopes=$n&back"; done
}

case "${1:-all}" in
  clips) start; clips ;;
  stills) start; stills ;;
  still) start; still "$2" "$3" "${4:-10}" ;;
  all) start; clips; stills ;;
esac
$SIM stop >/dev/null
say done
