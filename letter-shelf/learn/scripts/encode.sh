#!/bin/bash
# The page's media from the raw captures (learn/scripts/record.sh → ../.context/learn-raw).
# Loops are cut to one whole cycle of each demo, mid-rest to mid-rest, so they loop seamlessly
# (the cycle times are read off learn/scripts/motion.py's profiles). H.264, no sound, faststart.
set -euo pipefail
cd "$(dirname "$0")/.."   # learn/
RAW=../../.context/learn-raw
OUT=media
mkdir -p "$OUT"

loop() { # name in start seconds width [gop] [crf]
  local name=$1 in=$2 ss=$3 t=$4 w=$5 g=${6:-60} crf=${7:-26}
  ffmpeg -loglevel error -y -ss "$ss" -t "$t" -i "$RAW/$in.mov" -an \
    -vf "fps=30,scale=$w:-2:flags=lanczos" -c:v libx264 -profile:v high -preset slow -crf "$crf" \
    -g "$g" -keyint_min "$g" -sc_threshold 0 -pix_fmt yuv420p -movflags +faststart "$OUT/$name.mp4"
  ffmpeg -loglevel error -y -ss "$ss" -i "$RAW/$in.mov" -frames:v 1 -vf "scale=$w:-2:flags=lanczos" -q:v 3 "$OUT/$name.jpg"
  echo "$name.mp4 $(wc -c < "$OUT/$name.mp4") bytes"
}

# the hero: turn over, lift the flap, the letter out and open, read, put back (6.92 s)
loop hero flip 2.40 6.92 640
# one cycle each
# (shown about 200 px wide: 400 px is twice that)
loop open open 2.80 6.80 400
loop lift lift 2.00 2.40 400
loop switch switch 0.40 12.80 440 60 27
loop scrub scrub 0.40 9.60 400
# the hero's cycle again, for scrubbing against the timeline: a keyframe every 4 frames
loop timeline flip 2.40 6.92 440 6 27

# stills: phone frames cropped to what each figure is about
still() { # name in w [crop w:h:x:y]
  local name=$1 in=$2 w=$3 crop=${4:-}
  local vf="scale=$w:-2:flags=lanczos"
  [ -n "$crop" ] && vf="crop=$crop,$vf"
  ffmpeg -loglevel error -y -i "$RAW/$in.png" -vf "$vf" -q:v 3 "$OUT/$name.jpg"
}
# the envelope in focus with the ground round it (the same size each, so the views don't jump)
for v in front back back-flap; do still "env-$v" "$v" 720 1206:1560:0:510; done
still env-out out 720 1206:1560:0:930
# each stock: the envelope's back, turned over, cropped to the envelope
for n in 2 3 4 5 6 7; do still "type-$n" "type-$n" 600 1170:566:18:1006; done
for v in typed stationery receipt letterhead newsletter; do still "letter-$v" "letter-$v" 600 1206:2512:0:110; done
for v in rest swipe shred-2 read-fold panel; do still "$v" "$v" 600; done
still unfold strips-open 600 1206:2240:0:110
ls -la "$OUT" | awk '{s+=$5} END {print "media total", s, "bytes"}'
