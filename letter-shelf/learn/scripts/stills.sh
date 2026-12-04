#!/bin/bash
# The page's stills from David's own screenshots of the rigs and the app's earlier rounds
# (../.context/shots, ../.context/learn-rigs): downsized to twice the size they're shown at.
set -euo pipefail
cd "$(dirname "$0")/.."   # learn/
CTX=../../.context
OUT=media
j() { # out in width [crop]
  local vf="scale=$3:-2:flags=lanczos"
  [ -n "${4:-}" ] && vf="crop=$4,$vf"
  ffmpeg -loglevel error -y -i "$2" -vf "$vf" -q:v 3 "$OUT/$1.jpg"
}
# the rigs (headless Chrome, the Stamp Lab read-only)
j rig-studio "$CTX/learn-rigs/studio-default.png" 1600
j rig-motion "$CTX/learn-rigs/studio-motion.png" 1600
j rig-shelf "$CTX/learn-rigs/studio-shelf.png" 1600
j rig-lab "$CTX/learn-rigs/lab-studio.png" 1600
j rig-board "$CTX/learn-rigs/lab-board.png" 1600
j rig-harness "$CTX/cyl/app-anim.png" 1744
# the stamps' rounds, and every stamp on the shelf now
j stamps-posters "$CTX/shots/stamps-posters.png" 1200
j stamps-all "$CTX/shots/app-stamps.png" 1744
j stamp-amara "$CTX/shots/amara-stamp.png" 690
j frost "$CTX/frost-before-after.png" 1150
# the dial's rounds: the foot of the screen
FOOT=1206:1100:0:1522
j round-1 "$CTX/shots/dial/rest.png" 600 "$FOOT"
j round-2 "$CTX/shots/semi/rest.png" 600 "$FOOT"
j round-3 "$CTX/shots/arc/rest.png" 600 "$FOOT"
j round-4 "$CTX/shots/gaps/ruler-primary.png" 600 "$FOOT"
j round-5 "$CTX/shots/r5/arc-zoom.png" 600 "$FOOT"
j round-6 "$CTX/shots/r5/corner.png" 600 "$FOOT"
ls -la "$OUT"/*.jpg | awk '{s+=$5} END {print "stills", NR, s, "bytes"}'
